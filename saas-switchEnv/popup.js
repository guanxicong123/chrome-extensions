// 环境配置
const ENVIRONMENTS = {
  dev: {
    path: '/dev',
    name: '开发环境',
    desc: 'Development',
    url: 'https://saas-dev.quickegret.com',
    color: '#28a745'
  },
  sit: {
    path: '/sit',
    name: 'SIT 测试环境',
    desc: 'System Integration Test',
    url: 'https://saas-sit.quickegret.com',
    color: '#17a2b8'
  },
  uat: {
    path: '/uat',
    name: 'UAT 测试环境',
    desc: 'User Acceptance Test',
    url: 'https://saas-uat.quickegret.com',
    color: '#ffc107'
  }
}

// 检测是否是登录页面
function isLoginPage(url) {
  if (!url) return false
  // 检测 URL 中是否包含登录相关的路径或域名
  const loginPatterns = [
    /\/#\/login/i,
    /\/login/i,
    /\/signin/i,
    /\/sign-in/i,
    /-auth\.quickegret\.com/i // 登录域名格式：{env}-auth.quickegret.com
  ]
  return loginPatterns.some((pattern) => pattern.test(url))
}

// 从 URL 中提取环境信息
function extractEnvFromUrl(url) {
  if (!url) return null

  // 匹配模式：登录域名、SaaS 域名、路径
  const patterns = [
    { regex: /([a-z]+)-auth\.quickegret\.com/i, type: 'domain' },
    { regex: /saas-(dev|sit|uat)\.quickegret\.com/i, type: 'domain' },
    { regex: /\/(dev|sit|uat)(\/|#|$)/i, type: 'path' }
  ]

  try {
    const urlObj = new URL(url)
    const hostname = urlObj.hostname
    const fullUrl = url

    for (const { regex, type } of patterns) {
      const match = type === 'domain' ? hostname.match(regex) : fullUrl.match(regex)
      if (match && match[1]) {
        const envKey = match[1].toLowerCase()
        if (ENVIRONMENTS[envKey]) {
          return { key: envKey, path: ENVIRONMENTS[envKey].path, source: type }
        }
      }
    }
  } catch (e) {
    // URL 解析失败，使用字符串匹配
    for (const { regex, type } of patterns) {
      const match = url.match(regex)
      if (match && match[1]) {
        const envKey = match[1].toLowerCase()
        if (ENVIRONMENTS[envKey]) {
          return { key: envKey, path: ENVIRONMENTS[envKey].path, source: type }
        }
      }
    }
  }

  return null
}

// 获取当前环境
function getCurrentEnv() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0] || !tabs[0].id) {
        resolve({ key: 'dev', ...ENVIRONMENTS.dev, isLoginPage: false })
        return
      }

      const currentUrl = tabs[0].url || ''
      const isLogin = isLoginPage(currentUrl)

      // 如果是登录页面，从 URL 中提取环境
      if (isLogin) {
        const urlEnv = extractEnvFromUrl(currentUrl)
        if (urlEnv) {
          resolve({
            key: urlEnv.key,
            ...ENVIRONMENTS[urlEnv.key],
            isLoginPage: true,
            source: 'url'
          })
          return
        }
        // 如果 URL 中没有环境信息，默认 dev
        resolve({ key: 'dev', ...ENVIRONMENTS.dev, isLoginPage: true, source: 'url' })
        return
      }

      // 非登录页面，优先从 localStorage 获取，如果没有则从域名判断
      chrome.scripting.executeScript(
        {
          target: { tabId: tabs[0].id },
          func: () => {
            return {
              baseURL: localStorage.getItem('_baseURL'),
              currentUrl: window.location.href,
              hostname: window.location.hostname
            }
          }
        },
        (results) => {
          if (chrome.runtime.lastError) {
            console.error('Error:', chrome.runtime.lastError)
            // 如果脚本执行失败，尝试从 URL 中提取
            const urlEnv = extractEnvFromUrl(currentUrl)
            if (urlEnv) {
              resolve({
                key: urlEnv.key,
                ...ENVIRONMENTS[urlEnv.key],
                isLoginPage: false,
                source: 'domain'
              })
              return
            }
            resolve({ key: 'dev', ...ENVIRONMENTS.dev, isLoginPage: false })
            return
          }

          const data = results && results[0] ? results[0].result : {}
          const baseURL = data.baseURL

          // 如果 localStorage 中有 _baseURL，使用它
          if (baseURL) {
            for (const [key, env] of Object.entries(ENVIRONMENTS)) {
              if (env.path === baseURL) {
                resolve({ key, ...env, isLoginPage: false, source: 'localStorage' })
                return
              }
            }
          }

          // 如果 localStorage 中没有，从域名中提取环境
          const urlEnv = extractEnvFromUrl(data.currentUrl || currentUrl)
          if (urlEnv) {
            resolve({
              key: urlEnv.key,
              ...ENVIRONMENTS[urlEnv.key],
              isLoginPage: false,
              source: 'domain'
            })
            return
          }

          // 如果都提取不到，默认 dev
          resolve({ key: 'dev', ...ENVIRONMENTS.dev, isLoginPage: false, source: 'default' })
        }
      )
    })
  })
}

// 切换环境
function switchEnv(envKey) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0] || !tabs[0].id) {
      showNotification('无法访问当前标签页', 'error')
      return
    }

    const currentUrl = tabs[0].url || ''
    const isLogin = isLoginPage(currentUrl)
    const targetEnv = ENVIRONMENTS[envKey]

    chrome.scripting.executeScript(
      {
        target: { tabId: tabs[0].id },
        func: (envPath, newEnvKey, isLoginPage) => {
          // 如果是登录页面，需要先修改 URL，再跳转，最后设置 localStorage
          if (isLoginPage) {
            const currentUrl = window.location.href

            try {
              const urlObj = new URL(currentUrl)
              let newUrl = currentUrl

              // 1. 先修改 URL：替换域名中的环境前缀
              // 登录域名格式：{env}-auth.quickegret.com（如 dev-auth.quickegret.com）
              const authDomainPattern = /([a-z]+)-auth\.quickegret\.com/gi
              if (authDomainPattern.test(urlObj.hostname)) {
                urlObj.hostname = `${newEnvKey}-auth.quickegret.com`
                newUrl = urlObj.toString()
              }

              // SaaS 域名格式：saas-{env}.quickegret.com（如 saas-dev.quickegret.com）
              const saasDomainPattern = /saas-(dev|sit|uat)\.quickegret\.com/gi
              if (saasDomainPattern.test(urlObj.hostname)) {
                urlObj.hostname = `saas-${newEnvKey}.quickegret.com`
                newUrl = urlObj.toString()
              }

              // 2. 先提取 redirectUrl 参数（在替换路径之前，避免误替换）
              // 注意：SPA 应用的参数可能在 hash 中（如 #/login?clientId=saas&redirectUrl=...）
              let hashParams = null
              let searchParams = null
              let hasRedirectUrl = false
              let redirectUrl = null
              let originalRedirectUrlEncoded = null

              // 从 hash 中解析参数（如果 hash 包含查询参数）
              if (urlObj.hash && urlObj.hash.includes('?')) {
                const hashParts = urlObj.hash.split('?')
                const hashQueryString = hashParts[1]
                hashParams = new URLSearchParams(hashQueryString)
                if (hashParams.has('redirectUrl')) {
                  hasRedirectUrl = true
                  originalRedirectUrlEncoded = hashParams.get('redirectUrl') // 保存原始编码值
                  redirectUrl = decodeURIComponent(originalRedirectUrlEncoded)
                }
              }

              // 从 search 中解析参数（如果 search 存在）
              if (!hasRedirectUrl && urlObj.search) {
                searchParams = new URLSearchParams(urlObj.search)
                if (searchParams.has('redirectUrl')) {
                  hasRedirectUrl = true
                  originalRedirectUrlEncoded = searchParams.get('redirectUrl') // 保存原始编码值
                  redirectUrl = decodeURIComponent(originalRedirectUrlEncoded)
                }
              }

              // 3. 替换路径中的环境前缀（如 /dev/、/sit/、/uat/ 等）
              // 如果存在 redirectUrl，先临时替换它，避免被路径替换影响
              const pathPattern = /\/(dev|sit|uat)(\/|#|$)/gi
              if (hasRedirectUrl && originalRedirectUrlEncoded) {
                // 临时替换 redirectUrl 为占位符
                const placeholder = '__REDIRECT_URL_PLACEHOLDER__'
                newUrl = newUrl.replace(originalRedirectUrlEncoded, placeholder)
                // 执行路径替换
                newUrl = newUrl.replace(pathPattern, (match, env, suffix) => {
                  return `/${newEnvKey}${suffix || '/'}`
                })
                // 恢复 redirectUrl（稍后会被更新）
                newUrl = newUrl.replace(placeholder, originalRedirectUrlEncoded)
              } else {
                // 没有 redirectUrl，直接替换路径
                newUrl = newUrl.replace(pathPattern, (match, env, suffix) => {
                  return `/${newEnvKey}${suffix || '/'}`
                })
              }

              // 重新解析 URL（因为路径可能已改变）
              urlObj = new URL(newUrl)

              // 重新获取参数（因为 URL 已改变）
              if (hasRedirectUrl) {
                if (urlObj.hash && urlObj.hash.includes('?')) {
                  const hashParts = urlObj.hash.split('?')
                  const hashQueryString = hashParts[1]
                  hashParams = new URLSearchParams(hashQueryString)
                } else if (urlObj.search) {
                  searchParams = new URLSearchParams(urlObj.search)
                }
              }

              // 处理 redirectUrl
              if (hasRedirectUrl && redirectUrl) {
                // 在 redirectUrl 中添加或替换环境参数，用于跳转到本地链接后设置 localStorage
                try {
                  const redirectUrlObj = new URL(redirectUrl)
                  const redirectSearchParams = new URLSearchParams(redirectUrlObj.search)
                  // 先删除所有已存在的 __setBaseURL 参数（避免重复）
                  redirectSearchParams.delete('__setBaseURL')
                  // 然后设置新的值
                  redirectSearchParams.set('__setBaseURL', envPath)
                  redirectUrlObj.search = redirectSearchParams.toString()
                  redirectUrl = redirectUrlObj.toString()
                } catch (e) {
                  // 如果 redirectUrl 解析失败，使用简单方式添加或替换参数
                  // 先检查并移除已存在的 __setBaseURL 参数
                  redirectUrl = redirectUrl.replace(/[?&]__setBaseURL=[^&]*/gi, '')
                  const separator = redirectUrl.includes('?') ? '&' : '?'
                  redirectUrl += `${separator}__setBaseURL=${encodeURIComponent(envPath)}`
                }

                // 更新参数
                if (hashParams) {
                  hashParams.set('redirectUrl', encodeURIComponent(redirectUrl))
                  const hashParts = urlObj.hash.split('?')
                  const hashPath = hashParts[0]
                  urlObj.hash = `${hashPath}?${hashParams.toString()}`
                } else if (searchParams) {
                  searchParams.set('redirectUrl', encodeURIComponent(redirectUrl))
                  urlObj.search = searchParams.toString()
                }

                newUrl = urlObj.toString()
              }

              // 4. 跳转到新 URL（不在登录页面设置 localStorage，因为域名不同）
              window.location.href = newUrl
            } catch (e) {
              // URL 解析失败，使用简单替换
              let newUrl = currentUrl

              // 替换域名中的环境前缀
              newUrl = newUrl.replace(
                /([a-z]+)-auth\.quickegret\.com/gi,
                `${newEnvKey}-auth.quickegret.com`
              )
              newUrl = newUrl.replace(
                /saas-(dev|sit|uat)\.quickegret\.com/gi,
                `saas-${newEnvKey}.quickegret.com`
              )

              // 替换路径中的环境前缀
              newUrl = newUrl.replace(
                /\/(dev|sit|uat)(\/|#|$)/gi,
                (match, env, suffix) => `/${newEnvKey}${suffix || '/'}`
              )

              // 处理 redirectUrl 参数（可能在 hash 或 search 中）
              // 先尝试从 hash 中匹配（格式：#/login?redirectUrl=...）
              let redirectUrlMatch = newUrl.match(/#[^?]*\?[^#]*redirectUrl=([^&]+)/i)
              let isInHash = true

              // 如果 hash 中没有，尝试从 search 中匹配
              if (!redirectUrlMatch) {
                redirectUrlMatch = newUrl.match(/[?&]redirectUrl=([^&]+)/i)
                isInHash = false
              }

              if (redirectUrlMatch) {
                try {
                  const encodedRedirectUrl = redirectUrlMatch[1]
                  let redirectUrl = decodeURIComponent(encodedRedirectUrl)

                  // 在 redirectUrl 中添加或替换环境参数
                  // 先检查并移除已存在的 __setBaseURL 参数
                  redirectUrl = redirectUrl.replace(/[?&]__setBaseURL=[^&]*/gi, '')
                  const separator = redirectUrl.includes('?') ? '&' : '?'
                  redirectUrl += `${separator}__setBaseURL=${encodeURIComponent(envPath)}`

                  // 替换 URL 中的 redirectUrl
                  if (isInHash) {
                    // hash 中的参数
                    newUrl = newUrl.replace(
                      /(#[^?]*\?[^#]*redirectUrl=)[^&]+/i,
                      `$1${encodeURIComponent(redirectUrl)}`
                    )
                  } else {
                    // search 中的参数
                    newUrl = newUrl.replace(
                      /([?&]redirectUrl=)[^&]+/i,
                      `$1${encodeURIComponent(redirectUrl)}`
                    )
                  }
                } catch (decodeError) {
                  // 解码失败，继续使用原 URL
                }
              }

              // 跳转到新 URL（不在登录页面设置 localStorage）
              window.location.href = newUrl
            }
          } else {
            // 非登录页面：先设置 localStorage，再刷新
            localStorage.setItem('_baseURL', envPath)
            window.location.reload()
          }
        },
        args: [targetEnv.path, envKey, isLogin]
      },
      () => {
        if (chrome.runtime.lastError) {
          console.error('Error:', chrome.runtime.lastError)
          showNotification('切换失败: ' + chrome.runtime.lastError.message, 'error')
          return
        }

        updateUI()
        const actionText = isLogin ? '正在跳转...' : '正在刷新页面...'
        showNotification(`已切换到 ${targetEnv.name}，${actionText}`, 'success')
        setTimeout(() => window.close(), 500)
      }
    )
  })
}

// 刷新页面
function refreshPage() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0] && tabs[0].id) {
      chrome.tabs.reload(tabs[0].id)
      window.close()
    }
  })
}

// 更新 UI
async function updateUI() {
  try {
    const current = await getCurrentEnv()

    // 更新当前环境显示
    let envDisplayText = current.name
    if (current.isLoginPage) {
      envDisplayText += ' (登录页)'
    }
    document.getElementById('currentEnvValue').textContent = envDisplayText

    // 更新环境列表
    const envList = document.getElementById('envList')
    envList.innerHTML = ''

    Object.entries(ENVIRONMENTS).forEach(([key, env]) => {
      const envItem = document.createElement('div')
      envItem.className = `env-item ${key === current.key ? 'active' : ''}`
      envItem.innerHTML = `
        <div class="env-info">
          <div class="env-name">${env.name}</div>
          <div class="env-desc">${env.desc}</div>
        </div>
        <div class="env-path">${env.path}</div>
      `
      envItem.addEventListener('click', () => {
        if (key !== current.key) {
          switchEnv(key)
        }
      })
      envList.appendChild(envItem)
    })
  } catch (error) {
    console.error('Error updating UI:', error)
    document.getElementById('currentEnvValue').textContent = '加载失败'
  }
}

// 显示详情
async function showInfo() {
  try {
    const current = await getCurrentEnv()
    const infoPanel = document.getElementById('infoPanel')
    const infoCurrentEnv = document.getElementById('infoCurrentEnv')
    const infoPath = document.getElementById('infoPath')
    const infoUrl = document.getElementById('infoUrl')
    const infoStorage = document.getElementById('infoStorage')

    infoCurrentEnv.textContent = current.name + (current.isLoginPage ? ' (登录页)' : '')
    infoPath.textContent = current.path
    infoUrl.textContent = current.url

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0] || !tabs[0].id) {
        if (current.isLoginPage) {
          infoStorage.textContent = 'URL: ' + (tabs[0]?.url || '未知')
        } else {
          infoStorage.textContent = 'localStorage: /dev'
        }
        infoPanel.style.display = 'flex'
        return
      }

      if (current.isLoginPage) {
        // 登录页面显示 URL
        infoStorage.textContent = 'URL: ' + (tabs[0].url || '未知')
        infoPanel.style.display = 'flex'
      } else {
        // 非登录页面显示 localStorage
        chrome.scripting.executeScript(
          {
            target: { tabId: tabs[0].id },
            func: () => localStorage.getItem('_baseURL') || '/dev'
          },
          (results) => {
            if (chrome.runtime.lastError) {
              infoStorage.textContent = 'localStorage: /dev'
            } else {
              const value = results && results[0] ? results[0].result : '/dev'
              infoStorage.textContent = 'localStorage: ' + value
            }
            infoPanel.style.display = 'flex'
          }
        )
      }
    })
  } catch (error) {
    console.error('Error showing info:', error)
  }
}

// 关闭详情
function closeInfo() {
  document.getElementById('infoPanel').style.display = 'none'
}

// 显示通知
function showNotification(message, type = 'success') {
  // 创建临时通知元素
  const notification = document.createElement('div')
  const bgColor = type === 'error' ? '#dc3545' : '#28a745'
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: ${bgColor};
    color: white;
    padding: 12px 24px;
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    z-index: 10000;
    font-size: 14px;
    font-weight: 500;
    animation: slideDown 0.3s ease;
  `
  notification.textContent = message
  document.body.appendChild(notification)

  setTimeout(() => {
    notification.style.opacity = '0'
    notification.style.transition = 'opacity 0.3s ease'
    setTimeout(() => notification.remove(), 300)
  }, 2000)
}

// 添加动画样式
const style = document.createElement('style')
style.textContent = `
  @keyframes slideDown {
    from {
      opacity: 0;
      transform: translateX(-50%) translateY(-20px);
    }
    to {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
  }
`
document.head.appendChild(style)

// 事件监听
document.addEventListener('DOMContentLoaded', () => {
  updateUI()

  document.getElementById('refreshBtn').addEventListener('click', refreshPage)
  document.getElementById('infoBtn').addEventListener('click', showInfo)
  document.getElementById('closeInfoBtn').addEventListener('click', closeInfo)

  // 点击背景关闭详情
  document.getElementById('infoPanel').addEventListener('click', (e) => {
    if (e.target.id === 'infoPanel') {
      closeInfo()
    }
  })
})
