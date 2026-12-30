(() => {
  'use strict';

  const kinds = Object.freeze({overall: '资产全景照', label: '标签或差异照片', scene: '查找现场照片'});
  const labelFor = (kind, result) => kind === 'label' && result === 'matched' ? '资产标签照' : kinds[kind] || '盘点照片';
  let connection;

  function database() {
    if (!connection) connection = new Promise((resolve, reject) => {
      const request = indexedDB.open('erp-inventory-evidence', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('photos');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('照片存储暂不可用，请重试'));
    }).catch(error => { connection = undefined; throw error; });
    return connection;
  }

  async function write(photos, remove = false) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('photos', 'readwrite');
      const store = transaction.objectStore('photos');
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(new Error('照片保存失败，请检查本地存储空间后重试'));
      for (const {id, file} of photos) {
        if (remove) store.delete(id);
        else store.put(file, id);
      }
    });
  }

  async function read(id) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const request = db.transaction('photos').objectStore('photos').get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('照片读取失败'));
    });
  }

  async function verify(photos) {
    const files = await Promise.all(photos.map(photo => read(photo.id)));
    if (files.some(file => !file)) throw new Error('部分照片无法找到，请退回补拍。');
  }

  async function validate(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || !file.size || file.size > 8 * 1024 * 1024) {
      throw new Error('请选择 8 MB 以内的 JPG、PNG 或 WebP 照片');
    }
    try {
      const image = await createImageBitmap(file);
      image.close();
    } catch {
      throw new Error('无法读取此照片，请重新拍摄或选择');
    }
  }

  function gallery(photos = [], result) {
    const {escape: e} = AssetInventory;
    const groups = new Map(Object.keys(kinds).map(kind => [kind, []]));
    for (const photo of photos) {
      if (!groups.has(photo.kind)) groups.set(photo.kind, []);
      groups.get(photo.kind).push(photo);
    }
    return [...groups].filter(([, items]) => items.length).map(([kind, items]) => {
      const label = labelFor(kind, result);
      const tiles = items.map(({id}, index) => {
        const title = label + (items.length > 1 ? ' ' + (index + 1) : '');
        return '<button class="photo-tile photo-thumb" type="button" data-view-photo="' + e(id) +
          '" data-photo-title="' + e(title) + '" aria-label="' + e('预览' + title) +
          '"><img alt="" loading="lazy" hidden><span>读取中…</span></button>';
      }).join('');
      return '<section class="photo-group" aria-label="' + e(label) + '"><strong>' + e(label) +
        '</strong><div class="photo-gallery">' + tiles + '</div></section>';
    }).join('');
  }

  function mountGallery(root, showPhoto) {
    const urls = new Set();
    root.addEventListener('click', ({target}) => {
      const button = target.closest('[data-view-photo]');
      if (button) showPhoto({id: button.dataset.viewPhoto, label: button.dataset.photoTitle});
    });
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
      for (const tile of root.querySelectorAll('[data-view-photo]')) {
        read(tile.dataset.viewPhoto).then(file => {
          if (!tile.isConnected) return;
          if (!file) { tile.querySelector('span').textContent = '照片不可用'; return; }
          const image = tile.querySelector('img');
          const url = URL.createObjectURL(file);
          urls.add(url);
          image.src = url;
          image.hidden = false;
          tile.querySelector('span').hidden = true;
        }).catch(() => {
          if (tile.isConnected) tile.querySelector('span').textContent = '照片不可用';
        });
      }
    };
  }

  function viewer() {
    const dialog = document.querySelector('#photo-preview');
    const image = dialog.querySelector('img');
    const message = dialog.querySelector('p');
    let url;
    let sequence = 0;
    const reset = () => {
      if (url) URL.revokeObjectURL(url);
      url = undefined;
      image.removeAttribute('src');
      image.hidden = true;
    };
    dialog.addEventListener('close', () => { if (!dialog.open) { sequence++; reset(); } });
    return async ({id, label, file, src}) => {
      const current = ++sequence;
      reset();
      dialog.querySelector('h2').textContent = label;
      image.alt = label;
      message.textContent = '正在读取照片…';
      if (!dialog.open) dialog.showModal();
      try {
        if (src) {
          image.src = src;
          await image.decode();
          if (current !== sequence || !dialog.open) return;
          image.hidden = false;
          message.textContent = '';
          return;
        }
        const photo = file || await read(id);
        if (!photo) throw new Error('找不到此照片');
        const next = URL.createObjectURL(photo);
        if (current !== sequence || !dialog.open) { URL.revokeObjectURL(next); return; }
        url = next;
        image.src = url;
        image.hidden = false;
        message.textContent = '';
      } catch (error) { if (current === sequence) message.textContent = error.message; }
    };
  }

  window.InventoryEvidence = {kinds, labelFor, write, validate, verify, viewer, gallery, mountGallery};
})();
