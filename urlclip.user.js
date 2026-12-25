// ==UserScript==
// @name         URLClip
// @namespace    http://tampermonkey.net/
// @version      2025.09.24
// @description  Fetch title and favicon for URLClip
// @match        *://muvc.github.io/urlclip.html*
// @match        file:///*/urlclip.html*
// @grant        GM_xmlhttpRequest
// @connect      *
// ==/UserScript==

(function () {
  'use strict';

  function getCurrentHash() {
    const h = location.hash.trim();
    return h ? h : '#default';
  }
  
  const STORAGE_KEY = 'urlClipData' + getCurrentHash();

  function waitForElementByClass(className, callback) {
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          if (node.classList.contains(className)) callback(node);
          const matches = node.querySelectorAll?.(`.${className}`);
          matches?.forEach(el => callback(el));
        }
      }
    });

    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    } else {
      window.addEventListener('DOMContentLoaded', () => {
        observer.observe(document.body, { childList: true, subtree: true });
      });
    }
  }

  function loadDataArray() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }
  
  function saveDataArray(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function fetchMetadata(url, callback) {
    GM_xmlhttpRequest({
      method: "GET",
      url: url,
      onload: function (response) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(response.responseText, 'text/html');
        const title = doc.querySelector('title')?.innerText?.trim() || '';
        console.log("title=", title);

        let faviconUrl = '';
        const iconLink = doc.querySelector("link[rel='icon'], link[rel*='icon']");
        if (iconLink) {
          const href = iconLink.getAttribute('href');
          try {
            const base = new URL(url);
            faviconUrl = new URL(href, base).href;
          } catch (e) {}
        }

        if (faviconUrl) {
          callback({ title, faviconUrl });
          return;
        }

        const fallback = new URL('/favicon.ico', url).href;
        GM_xmlhttpRequest({
          method: "GET",
          url: fallback,
          responseType: "blob",
          onload: function (iconResp) {
            if (
              iconResp.status === 200 &&
              iconResp.response &&
              iconResp.response.type.startsWith('image')
            ) {
              callback({ title, faviconUrl: fallback });
            } else {
              callback({ title, faviconUrl: '' });
            }
          },
          onerror: function () {
            callback({ title: '', faviconUrl: '' });
          }
        });
      },
      onerror: function () {
        callback({ title: '', faviconUrl: '' });
      }
    });
  }

  waitForElementByClass('bookmark-item', (elem) => {
    const url = elem.getAttribute('data-url');
    if (!url) return;

    const data = loadDataArray();
    const index = data.findIndex(item => item.url === url);
    if (index === -1) return;

    const entry = data[index];
    if (entry.title && entry.faviconUrl) return;

    fetchMetadata(url, ({ title, faviconUrl }) => {
      if (!title && !faviconUrl) return;
      if (title) {
        data[index].title = title;
        elem.setAttribute('title', title);
        elem.dataset.title = title;
      }
      if (faviconUrl) {
        data[index].faviconUrl = faviconUrl;
        elem.dataset.faviconUrl = faviconUrl;
        const img = elem.querySelector('img');
        if (img) img.src = faviconUrl;
      }

      saveDataArray(data);
    });

  });
})();
