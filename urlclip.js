const container = document.getElementById('container');
const addBtn = document.getElementById('addBtn');
const urlInput = document.getElementById('urlInput');
const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const importFile = document.getElementById('importFile');
const bookmarkSetSelector = document.getElementById('bookmarkSetSelector');

function getCurrentHash() {
  const h = location.hash.trim();
  return h ? h : '#default';
}

function getStorageKey() {
  return 'urlClipData' + getCurrentHash();
}

function getAllBookmarkSets() {
  const sets = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key.startsWith('urlClipData#')) {
      const tag = key.substring('urlClipData'.length);
      sets.push(tag);
    }
  }
  if (!sets.includes('#default')) sets.push('#default');
  return sets.sort();
}

function populateSelector() {
  const sets = getAllBookmarkSets();
  bookmarkSetSelector.innerHTML = '';
  sets.forEach(set => {
    const option = document.createElement('option');
    option.value = set;
    option.textContent = set === '#default' ? 'default' : set.slice(1);
    if (set === getCurrentHash()) option.selected = true;
    bookmarkSetSelector.appendChild(option);
  });
}

bookmarkSetSelector.addEventListener('change', () => {
  location.hash = bookmarkSetSelector.value;
});

addBtn.addEventListener('click', () => {
  const url = urlInput.value.trim();
  if (!url) return alert('Please enter a URL');
  createBookmarkItem(url);
  saveToLocalStorage();
  urlInput.value = '';
  urlInput.focus();
});

urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    addBtn.click();
  }
});

exportBtn.addEventListener('click', () => {
  const data = localStorage.getItem(getStorageKey());
  if (!data) return alert("No data");

  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;

  let filename = getCurrentHash().slice(1) || 'default';
  a.download = `urlclip-backup-${filename}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

importBtn.addEventListener('click', () => {
  importFile.click();
});

importFile.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      const imported = JSON.parse(evt.target.result);
      if (!Array.isArray(imported)) throw new Error("Invalid format");

      const confirmed = confirm("Overwitten OK?");
      if (!confirmed) return;

      localStorage.setItem(getStorageKey(), JSON.stringify(imported));
      container.innerHTML = '';
      loadFromLocalStorage();
      alert("Imported");

    } catch (e) {
      alert("Invalid file");
      console.error(e);
    }
  };
  reader.readAsText(file);
});

function createBookmarkItem(url, comment = "", title = "", faviconUrl = "") {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname;
    const fallbackFavicon = `https://www.google.com/s2/favicons?domain=${hostname}&sz=48`;
    const iconUrl = faviconUrl || fallbackFavicon;

    const wrapper = document.createElement('div');
    wrapper.className = 'bookmark-item';
    wrapper.draggable = true;
    wrapper.dataset.url = url;
    wrapper.dataset.comment = comment;
    wrapper.dataset.title = title;
    wrapper.dataset.faviconUrl = faviconUrl;

    const tooltipText = comment || title || url;
    wrapper.title = tooltipText;

    const link = document.createElement('a');
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const img = document.createElement('img');
    img.src = iconUrl;
    img.alt = hostname;
    img.className = 'bookmark-icon';
    link.appendChild(img);

    const removeBtn = document.createElement('div');
    removeBtn.className = 'remove-btn';
    removeBtn.textContent = 'x';
    removeBtn.onclick = () => {
      const confirmDelete = confirm("Really OK?");
      if (confirmDelete) {
        wrapper.remove();
        saveToLocalStorage();
      }
    };

    const editBtn = document.createElement('div');
    editBtn.className = 'edit-btn';
    editBtn.textContent = '✎';
    editBtn.onclick = () => {
      const newComment = prompt("Edit comment", wrapper.dataset.comment || '');
      if (newComment !== null) {
	wrapper.dataset.comment = newComment.trim();
	let label = wrapper.querySelector('.bookmark-comment');
	if (newComment.trim()) {
	  if (!label) {
	    label = document.createElement('div');
	    label.className = 'bookmark-comment';
	    wrapper.appendChild(label);
	  }
	  label.textContent = newComment.trim();
	} else if (label) {
	  label.remove();
	}
	wrapper.title = newComment.trim() || wrapper.dataset.title || wrapper.dataset.url;
	saveToLocalStorage();
      }
    };

    wrapper.appendChild(link);
    if (comment) {
      const commentLabel = document.createElement('div');
      commentLabel.className = 'bookmark-comment';
      commentLabel.textContent = comment;
      wrapper.appendChild(commentLabel);
    }

    wrapper.appendChild(removeBtn);
    wrapper.appendChild(editBtn);
    container.appendChild(wrapper);

    enableDragAndDrop();

  } catch (e) {
    alert('Invalid URL');
  }
}

function enableDragAndDrop() {
  let dragSrcEl;
  const wrappers = container.querySelectorAll('.bookmark-item');
  wrappers.forEach(wrapper => {
    wrapper.addEventListener('dragstart', (e) => {
      dragSrcEl = wrapper;
      wrapper.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    wrapper.addEventListener('dragend', () => {
      wrapper.classList.remove('dragging');
      saveToLocalStorage();
    });
    wrapper.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });
    wrapper.addEventListener('drop', (e) => {
      e.preventDefault();
      if (dragSrcEl !== wrapper) {
        const all = Array.from(container.children);
        const srcIndex = all.indexOf(dragSrcEl);
        const targetIndex = all.indexOf(wrapper);
        if (srcIndex < targetIndex) {
          container.insertBefore(dragSrcEl, wrapper.nextSibling);
        } else {
          container.insertBefore(dragSrcEl, wrapper);
        }
      }
    });
  });
}

function saveToLocalStorage() {
  const items = [];
  container.querySelectorAll('.bookmark-item').forEach(elem => {
    items.push({
      url: elem.dataset.url,
      comment: elem.dataset.comment,
      title: elem.dataset.title,
      faviconUrl: elem.dataset.faviconUrl,
    });
  });
  localStorage.setItem(getStorageKey(), JSON.stringify(items));
}

function loadFromLocalStorage() {
  container.innerHTML = '';
  const dataRaw = localStorage.getItem(getStorageKey());
  if (!dataRaw) return;

  try {
    const data = JSON.parse(dataRaw);
    if (!Array.isArray(data)) throw new Error("Invalid data");
    data.forEach(({ url, comment, title, faviconUrl }) => {
      createBookmarkItem(url, comment, title, faviconUrl);
    });
  } catch (e) {
    alert("Failed to parse");
  }
}

window.addEventListener('load', () => {
  populateSelector();
  loadFromLocalStorage();
});

window.addEventListener('hashchange', () => {
  populateSelector();
  loadFromLocalStorage();
});

window.addEventListener('storage', (e) => {
  if (!e.key) return;
  if (!e.key.startsWith('urlClipData')) return;
  if (e.key === getStorageKey()) {
    loadFromLocalStorage();
  }
  populateSelector();
});
