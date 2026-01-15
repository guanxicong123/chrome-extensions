// 内容脚本，用于在页面加载时同步环境设置
// 自动检测当前环境并设置到 localStorage

;(function () {
  'use strict'

  // 环境配置
  const ENVIRONMENTS = {
    dev: '/dev',
    sit: '/sit',
    uat: '/uat'
  }

  // 从 URL 中提取环境信息
  function extractEnvFromUrl() {
    const url = window.location.href
    const hostname = window.location.hostname

    try {
      // 1. 优先从登录域名中提取环境（格式：{env}-auth.quickegret.com）
      const authDomainPattern = /^([a-z]+)-auth\.quickegret\.com$/i
      const authDomainMatch = hostname.match(authDomainPattern)

      if (authDomainMatch && authDomainMatch[1]) {
        const envKey = authDomainMatch[1].toLowerCase()
        if (ENVIRONMENTS[envKey]) {
          return ENVIRONMENTS[envKey]
        }
      }

      // 2. 从 SaaS 域名中提取环境（格式：saas-{env}.quickegret.com）
      const saasDomainPattern = /^saas-(dev|sit|uat)\.quickegret\.com$/i
      const saasDomainMatch = hostname.match(saasDomainPattern)

      if (saasDomainMatch && saasDomainMatch[1]) {
        const envKey = saasDomainMatch[1].toLowerCase()
        if (ENVIRONMENTS[envKey]) {
          return ENVIRONMENTS[envKey]
        }
      }

      // 3. 从路径中提取环境（格式：/dev/、/sit/、/uat/ 等）
      const pathPattern = /\/(dev|sit|uat)(\/|#|$)/i
      const pathMatch = url.match(pathPattern)

      if (pathMatch && pathMatch[1]) {
        const envKey = pathMatch[1].toLowerCase()
        if (ENVIRONMENTS[envKey]) {
          return ENVIRONMENTS[envKey]
        }
      }
    } catch (e) {
      console.error('提取环境信息失败:', e)
    }

    return null
  }

  // 检测是否是登录页面
  function isLoginPage() {
    const url = window.location.href
    const loginPatterns = [
      /\/#\/login/i,
      /\/login/i,
      /\/signin/i,
      /\/sign-in/i,
      /-auth\.quickegret\.com/i
    ]
    return loginPatterns.some((pattern) => pattern.test(url))
  }

  // 检测是否是本地环境
  function isLocalEnvironment() {
    const hostname = window.location.hostname
    return (
      hostname.includes('local.quickegret.com') ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1'
    )
  }

  // 自动设置环境到 localStorage
  function autoSetEnvironment() {
    // 优先处理：如果 URL 中有 __setBaseURL 参数，立即设置 localStorage（在页面渲染之前）
    try {
      let envPath = null
      let urlParams = null
      let isInHash = false

      // 先检查 search 中的参数
      if (window.location.search) {
        urlParams = new URLSearchParams(window.location.search)
        if (urlParams.has('__setBaseURL')) {
          envPath = urlParams.get('__setBaseURL')
          isInHash = false
        }
      }

      // 如果 search 中没有，检查 hash 中的参数（格式：#/?__setBaseURL=/dev 或 #/__setBaseURL=/dev）
      if (!envPath && window.location.hash) {
        // 检查 hash 中是否包含查询参数
        if (window.location.hash.includes('?')) {
          const hashParts = window.location.hash.split('?')
          const hashQueryString = hashParts[1]
          urlParams = new URLSearchParams(hashQueryString)
          if (urlParams.has('__setBaseURL')) {
            envPath = urlParams.get('__setBaseURL')
            isInHash = true
          }
        }

        // 如果 hash 中没有查询参数，检查 hash 本身是否包含 __setBaseURL
        if (!envPath && window.location.hash.includes('__setBaseURL')) {
          const hashMatch = window.location.hash.match(/[?&]__setBaseURL=([^&]+)/i)
          if (hashMatch && hashMatch[1]) {
            envPath = decodeURIComponent(hashMatch[1])
            isInHash = true
          }
        }
      }

      if (envPath) {
        // 立即设置 localStorage（在页面渲染之前）
        localStorage.setItem('_baseURL', envPath)

        // 延迟移除 URL 中的临时参数（不影响 localStorage 的设置）
        setTimeout(() => {
          try {
            if (isInHash) {
              // hash 中的参数
              if (window.location.hash.includes('?')) {
                const hashParts = window.location.hash.split('?')
                const hashPath = hashParts[0]
                const hashQueryString = hashParts[1]
                const hashParams = new URLSearchParams(hashQueryString)
                hashParams.delete('__setBaseURL')
                const newSearch = hashParams.toString()
                const newUrl =
                  window.location.pathname +
                  window.location.search +
                  (hashPath || '#') +
                  (newSearch ? '?' + newSearch : '')
                window.history.replaceState({}, '', newUrl)
              } else {
                // hash 字符串中的参数
                const newHash = window.location.hash.replace(/[?&]__setBaseURL=[^&]*/gi, '')
                const newUrl = window.location.pathname + window.location.search + (newHash || '#')
                window.history.replaceState({}, '', newUrl)
              }
            } else {
              // search 中的参数
              const searchParams = new URLSearchParams(window.location.search)
              searchParams.delete('__setBaseURL')
              const newSearch = searchParams.toString()
              const newUrl =
                window.location.pathname + window.location.hash + (newSearch ? '?' + newSearch : '')
              window.history.replaceState({}, '', newUrl)
            }
          } catch (e) {
            console.error('移除 URL 参数失败:', e)
          }
        }, 100)
        return
      }
    } catch (e) {
      console.error('处理 __setBaseURL 参数失败:', e)
    }

    // 情况一：如果是登录页面，删除 localStorage 中的 _baseURL
    if (isLoginPage()) {
      if (localStorage.getItem('_baseURL')) {
        localStorage.removeItem('_baseURL')
      }
      return
    }

    // 情况二：如果是本地环境，立即从 URL 中提取环境并设置到 localStorage
    if (isLocalEnvironment()) {
      const envPath = extractEnvFromUrl()
      if (envPath) {
        const currentBaseURL = localStorage.getItem('_baseURL')
        if (currentBaseURL !== envPath) {
          localStorage.setItem('_baseURL', envPath)
        }
      }
      return
    }

    // 情况三：非登录页面，从 URL 中提取环境并设置到 localStorage
    const envPath = extractEnvFromUrl()

    if (envPath) {
      const currentBaseURL = localStorage.getItem('_baseURL')
      if (currentBaseURL !== envPath) {
        localStorage.setItem('_baseURL', envPath)
      }
    }
  }

  // 页面开始加载时立即设置环境（不等待页面加载完成）
  autoSetEnvironment()

  // 监听路由变化（适用于 SPA 应用）
  let lastUrl = window.location.href
  const checkUrlChange = () => {
    const currentUrl = window.location.href
    if (currentUrl !== lastUrl) {
      lastUrl = currentUrl
      // 延迟一下，确保路由变化完成
      setTimeout(autoSetEnvironment, 100)
    }
  }

  // 使用 MutationObserver 监听 DOM 变化（适用于 Vue Router 等）
  const initMutationObserver = () => {
    if (document.body) {
      const observer = new MutationObserver(checkUrlChange)
      observer.observe(document.body, {
        childList: true,
        subtree: true
      })
    } else {
      // 如果 body 还没创建，等待 DOMContentLoaded 后再初始化
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMutationObserver)
      } else {
        // 如果已经加载完成但 body 还不存在，延迟重试
        setTimeout(initMutationObserver, 100)
      }
    }
  }

  // 初始化 MutationObserver
  initMutationObserver()

  // 监听 popstate 事件（浏览器前进后退）
  window.addEventListener('popstate', () => {
    setTimeout(autoSetEnvironment, 100)
  })

  // 监听来自 popup 的消息
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getEnv') {
      const baseURL = localStorage.getItem('_baseURL') || '/dev'
      sendResponse({ baseURL })
    } else if (request.action === 'setEnv') {
      localStorage.setItem('_baseURL', request.baseURL)
      sendResponse({ success: true })
    }
    return true
  })
})()
