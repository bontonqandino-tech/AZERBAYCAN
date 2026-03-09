const ADMIN_CODE = "0706666670";
const USER_CODE = "55555";
const DB_NAME = 'AzerbaijaniDB';
const STORE_VERSION = 2;
const MAX_STORAGE = 107374182400; // 100 ГБ (100000000000 байт)

let isAdmin = false;
let isAuthenticated = false;
let currentLanguage = 'az';
let videos = [];
let pdfFiles = [];
let filteredVideos = [];
let filteredPdfs = [];
let db = null;

const translations = {
    az: {
        mainTitle: 'Azərbaycanca Öyrən',
        adminTitle: 'Admin Panel',
        videoManageTitle: 'Video İdarə Et',
        pdfManageTitle: 'PDF İdarə Et',
        adminCode: 'Kod daxil edin',
        addVideo: 'Video Əlavə Et',
        deleteVideo: 'Video Sil',
        videoTitle: 'Video başlığı',
        uploadPdf: 'PDF Yükləyin',
        deletePdf: 'PDF Sil',
        videosTitle: 'Videolar',
        pdfTitle: 'PDF Materialları',
        noVideos: 'Video yoxdur',
        noPdf: 'PDF yoxdur',
        pleaseLogin: 'Zəhmə olmasa giriş edin!',
        footerText: '© 2026 Azərbaycanca Öyrən. Bütün hüquqlar qorunur.',
        invalidCode: 'Kod yanlışdır!',
        invalidUrl: 'YouTube linki yanlışdır!',
        confirmDelete: 'Silmək istəyirsiniz?',
        confirmDeletePdf: 'PDF silmək istəyirsiniz?',
        selectPdf: 'Zəhmə olmasa PDF seçin!',
        pdfName: 'PDF adı',
        searchPlaceholder: 'Videoları axtar...',
        searchPdfPlaceholder: 'PDF axtar...',
        loading: 'Yüklənir...',
        success: 'Uğurlu!',
        download: 'Yükləyi'
    },
    ru: {
        mainTitle: 'Научитесь азербайджанскому',
        adminTitle: 'Панель администратора',
        videoManageTitle: 'Управление видео',
        pdfManageTitle: 'Управление PDF',
        adminCode: 'Введите код',
        addVideo: 'Добавить видео',
        deleteVideo: 'Удалить видео',
        videoTitle: 'Название видео',
        uploadPdf: 'Загрузить PDF',
        deletePdf: 'Удалить PDF',
        videosTitle: 'Видео',
        pdfTitle: 'PDF материалы',
        noVideos: 'Нет видео',
        noPdf: 'PDF нет',
        pleaseLogin: 'Пожалуйста, войдите!',
        footerText: '© 2026 Научитесь азербайджанскому. Все права защищены.',
        invalidCode: 'Неверный код!',
        invalidUrl: 'Неверная YouTube ссылка!',
        confirmDelete: 'Удалить?',
        confirmDeletePdf: 'Удалить PDF?',
        selectPdf: 'Выберите PDF файл!',
        pdfName: 'Название PDF',
        searchPlaceholder: 'Искать видео...',
        searchPdfPlaceholder: 'Поиск PDF...',
        loading: 'Загрузка...',
        success: 'Успешно!',
        download: 'Скачать'
    },
    en: {
        mainTitle: 'Learn Azerbaijani',
        adminTitle: 'Admin Panel',
        videoManageTitle: 'Manage Videos',
        pdfManageTitle: 'Manage PDF',
        adminCode: 'Enter code',
        addVideo: 'Add Video',
        deleteVideo: 'Delete Video',
        videoTitle: 'Video title',
        uploadPdf: 'Upload PDF',
        deletePdf: 'Delete PDF',
        videosTitle: 'Videos',
        pdfTitle: 'PDF Materials',
        noVideos: 'No videos',
        noPdf: 'No PDF',
        pleaseLogin: 'Please login!',
        footerText: '© 2026 Learn Azerbaijani. All rights reserved.',
        invalidCode: 'Wrong code!',
        invalidUrl: 'Invalid YouTube link!',
        confirmDelete: 'Delete?',
        confirmDeletePdf: 'Delete PDF?',
        selectPdf: 'Please select a PDF file!',
        pdfName: 'PDF name',
        searchPlaceholder: 'Search videos...',
        searchPdfPlaceholder: 'Search PDF...',
        loading: 'Loading...',
        success: 'Success!',
        download: 'Download'
    }
};

// ===== Запрос большого хранилища =====
async function requestPersistentStorage() {
    try {
        if (navigator.storage && navigator.storage.persist) {
            const isPersisted = await navigator.storage.persist();
            console.log('💾 Постоянное хранилище:', isPersisted ? '✅ Да' : '❌ Нет');
        }
        
        if (navigator.storage && navigator.storage.estimate) {
            const estimate = await navigator.storage.estimate();
            console.log('📊 Доступное хранилище:', (estimate.quota / 1024 / 1024 / 1024).toFixed(2), 'ГБ');
        }
    } catch (error) {
        console.error('Ошибка при запросе хранилища:', error);
    }
}

// ===== IndexedDB Инициализация =====
function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, STORE_VERSION);
        
        request.onerror = () => {
            console.error('❌ Ошибка при открытии базы данных');
            reject(request.error);
        };
        
        request.onsuccess = () => {
            db = request.result;
            console.log('✅ База данных открыта');
            
            // Устанавливаем большой лимит
            if (db.setQuota) {
                db.setQuota(MAX_STORAGE);
                console.log('✅ Установлен лимит хранилища:', (MAX_STORAGE / 1024 / 1024 / 1024).toFixed(0), 'ГБ');
            }
            
            loadAllData();
            resolve(db);
        };
        
        request.onupgradeneeded = (event) => {
            const database = event.target.result;
            
            // Создаем Object Store для видео
            if (!database.objectStoreNames.contains('videos')) {
                database.createObjectStore('videos', { keyPath: 'id' });
                console.log('✅ Store для видео создан');
            }
            
            // Создаем Object Store для PDF
            if (!database.objectStoreNames.contains('pdfs')) {
                const pdfStore = database.createObjectStore('pdfs', { keyPath: 'id' });
                pdfStore.createIndex('name', 'name', { unique: false });
                console.log('✅ Store для PDF создан');
            }
        };
    });
}

// ===== Загрузка всех данных =====
function loadAllData() {
    loadVideosFromDB();
    loadPdfsFromDB();
}

function loadVideosFromDB() {
    if (!db) return;
    
    const transaction = db.transaction(['videos'], 'readonly');
    const store = transaction.objectStore('videos');
    const request = store.getAll();
    
    request.onsuccess = () => {
        videos = request.result;
        console.log('✅ Видео загружены:', videos.length);
        showUserPanel();
    };
}

function loadPdfsFromDB() {
    if (!db) return;
    
    const transaction = db.transaction(['pdfs'], 'readonly');
    const store = transaction.objectStore('pdfs');
    const request = store.getAll();
    
    request.onsuccess = () => {
        pdfFiles = request.result;
        console.log('✅ PDF загружены:', pdfFiles.length);
        updateStorageInfo();
        showUserPanel();
    };
}

// ===== Информация о хранилище =====
function updateStorageInfo() {
    if (isAdmin && navigator.storage && navigator.storage.estimate) {
        navigator.storage.estimate().then(estimate => {
            const used = estimate.usage;
            const quota = estimate.quota;
            const percent = Math.round((used / quota) * 100);
            
            const storageInfo = document.getElementById('storageInfo');
            if (storageInfo) {
                const usedGB = (used / 1024 / 1024 / 1024).toFixed(2);
                const quotaGB = (quota / 1024 / 1024 / 1024).toFixed(2);
                
                storageInfo.innerHTML = `
                    <div class="storage-bar">
                        <div class="storage-used" style="width: ${Math.min(percent, 100)}%"></div>
                    </div>
                    <p class="storage-text">💾 Использовано: ${usedGB} ГБ из ${quotaGB} ГБ (${percent}%)</p>
                `;
                console.log(`📊 Хранилище: ${usedGB} ГБ / ${quotaGB} ГБ`);
            }
        });
    }
}

function setLanguage(lang) {
    currentLanguage = lang;
    document.documentElement.lang = lang;
    updateUI();
}

function authenticate() {
    const code = document.getElementById('adminCode').value.trim();
    
    console.log('Введённый код:', code);
    
    if (code === ADMIN_CODE) {
        isAdmin = true;
        isAuthenticated = true;
        document.getElementById('adminPanel').classList.remove('hidden');
        document.getElementById('adminCode').value = '';
        updateStorageInfo();
        showAdminPanel();
        console.log('✅ Админ режим активирован!');
    } else if (code === USER_CODE) {
        isAdmin = false;
        isAuthenticated = true;
        document.getElementById('adminPanel').classList.add('hidden');
        document.getElementById('adminCode').value = '';
        showUserPanel();
        console.log('✅ Пользовательский режим активирован!');
    } else {
        alert(translations[currentLanguage].invalidCode);
        document.getElementById('adminCode').value = '';
        isAuthenticated = false;
        console.log('❌ Неверный код!');
    }
}

function addVideo() {
    if (!isAdmin) {
        alert(translations[currentLanguage].pleaseLogin);
        return;
    }

    const url = document.getElementById('videoUrl').value.trim();
    const title = document.getElementById('videoTitle').value.trim();
    
    if (!url || !title) {
        alert('Заполните все поля!');
        return;
    }
    
    const embedUrl = getYouTubeEmbedUrl(url);
    
    if (embedUrl) {
        const videoObj = { url: embedUrl, title, id: Date.now() };
        
        const transaction = db.transaction(['videos'], 'readwrite');
        const store = transaction.objectStore('videos');
        store.add(videoObj);
        
        transaction.oncomplete = () => {
            videos.push(videoObj);
            console.log('✅ Видео добавлено!');
            alert('✅ Видео успешно добавлено!');
            showAdminPanel();
            document.getElementById('videoUrl').value = '';
            document.getElementById('videoTitle').value = '';
            document.getElementById('searchInput').value = '';
        };
    } else {
        alert(translations[currentLanguage].invalidUrl);
    }
}

function deleteVideo(id) {
    if (!isAdmin) return;

    if (confirm(translations[currentLanguage].confirmDelete)) {
        const transaction = db.transaction(['videos'], 'readwrite');
        const store = transaction.objectStore('videos');
        store.delete(id);
        
        transaction.oncomplete = () => {
            videos = videos.filter(v => v.id !== id);
            showAdminPanel();
            console.log('✅ Видео удалено!');
        };
    }
}

function uploadPdf() {
    if (!isAdmin) {
        alert(translations[currentLanguage].pleaseLogin);
        return;
    }

    const input = document.getElementById('pdfInput');
    const pdfName = document.getElementById('pdfName').value.trim();
    const file = input.files[0];
    
    if (!file) {
        alert(translations[currentLanguage].selectPdf);
        return;
    }
    
    if (!pdfName) {
        alert('Пожалуйста, введите название PDF!');
        return;
    }
    
    if (file.type !== 'application/pdf') {
        alert('Это не PDF файл!');
        return;
    }

    const uploadBtn = document.getElementById('uploadPdfBtn');
    const originalText = uploadBtn.textContent;
    uploadBtn.textContent = translations[currentLanguage].loading;
    uploadBtn.disabled = true;
    
    const reader = new FileReader();
    
    reader.onprogress = (event) => {
        if (event.lengthComputable) {
            const percent = Math.round((event.loaded / event.total) * 100);
            uploadBtn.textContent = `${translations[currentLanguage].loading} ${percent}%`;
        }
    };
    
    reader.onload = (e) => {
        try {
            const pdfData = e.target.result;
            const pdfObj = {
                id: Date.now(),
                name: pdfName,
                data: pdfData,
                originalFileName: file.name,
                size: file.size,
                uploadDate: new Date().toLocaleString(),
                type: 'application/pdf'
            };
            
            const transaction = db.transaction(['pdfs'], 'readwrite');
            const store = transaction.objectStore('pdfs');
            store.add(pdfObj);
            
            transaction.oncomplete = () => {
                pdfFiles.push(pdfObj);
                console.log('✅ PDF сохранён в базе данных!');
                console.log('📄 Размер PDF:', (file.size / 1024 / 1024).toFixed(2), 'МБ');
                alert('✅ PDF успешно загружен!');
                showAdminPanel();
                input.value = '';
                document.getElementById('pdfName').value = '';
                updateStorageInfo();
                uploadBtn.textContent = originalText;
                uploadBtn.disabled = false;
            };
            
            transaction.onerror = () => {
                alert('Ошибка при сохранении PDF!');
                uploadBtn.textContent = originalText;
                uploadBtn.disabled = false;
            };
            
        } catch (error) {
            console.error('Ошибка:', error);
            alert('Ошибка при загрузке PDF!');
            uploadBtn.textContent = originalText;
            uploadBtn.disabled = false;
        }
    };
    
    reader.onerror = () => {
        alert('Ошибка при чтении файла!');
        uploadBtn.textContent = originalText;
        uploadBtn.disabled = false;
    };
    
    reader.readAsDataURL(file);
}

function deletePdf(id) {
    if (!isAdmin) return;

    if (confirm(translations[currentLanguage].confirmDeletePdf)) {
        const transaction = db.transaction(['pdfs'], 'readwrite');
        const store = transaction.objectStore('pdfs');
        store.delete(id);
        
        transaction.oncomplete = () => {
            pdfFiles = pdfFiles.filter(p => p.id !== id);
            showAdminPanel();
            updateStorageInfo();
            console.log('✅ PDF удалён!');
        };
    }
}

function downloadPdf(pdfData, pdfName, originalFileName) {
    try {
        // Создаём blob из данных
        const byteCharacters = atob(pdfData.split(',')[1]);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        
        // Создаём URL и скачиваем
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${pdfName || originalFileName || 'document'}.pdf`;
        
        // Добавляем в DOM, кликаем и удаляем
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        // Освобождаем URL
        window.URL.revokeObjectURL(url);
        
        console.log('✅ PDF скачан:', link.download);
    } catch (error) {
        console.error('Ошибка при скачивании PDF:', error);
        alert('Ошибка при скачивании PDF!');
    }
}

function getYouTubeEmbedUrl(url) {
    if (!url) return null;
    
    url = url.trim();
    
    const patterns = [
        /(?:youtube\.com\/watch\?v=([^&\s]+))/,
        /(?:youtu\.be\/([^&\s]+))/,
        /(?:youtube\.com\/embed\/([^&\s]+))/,
        /(?:youtube\.com\/v\/([^&\s]+))/,
        /(?:^|\/)([a-zA-Z0-9_-]{11})(?:$|\s)/
    ];
    
    for (let pattern of patterns) {
        const match = url.match(pattern);
        if (match && match[1]) {
            return `https://www.youtube.com/embed/${match[1]}?rel=0`;
        }
    }
    
    return null;
}

function filterVideos() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase().trim();
    
    if (!searchTerm) {
        if (isAdmin) {
            showAdminPanel();
        } else {
            showUserPanel();
        }
        return;
    }
    
    filteredVideos = videos.filter(video => 
        video.title.toLowerCase().includes(searchTerm)
    );
    
    displayVideos(filteredVideos);
}

function filterPdfs() {
    const searchTerm = document.getElementById('searchInputPdf').value.toLowerCase().trim();
    
    if (!searchTerm) {
        displayPdfs(pdfFiles);
        return;
    }
    
    filteredPdfs = pdfFiles.filter(pdf => 
        pdf.name.toLowerCase().includes(searchTerm)
    );
    
    displayPdfs(filteredPdfs);
}

function displayVideos(videoList) {
    const videoContainer = document.getElementById('videosContainer');
    
    if (videoList.length > 0) {
        if (isAdmin) {
            videoContainer.innerHTML = videoList.map(video => `
                <div class="video-card">
                    <iframe src="${video.url}" allowfullscreen></iframe>
                    <div class="video-info">
                        <div class="video-title">${escapeHtml(video.title)}</div>
                        <div class="video-actions">
                            <button onclick="deleteVideo(${video.id})" class="btn btn-danger">${translations[currentLanguage].deleteVideo}</button>
                        </div>
                    </div>
                </div>
            `).join('');
        } else {
            videoContainer.innerHTML = videoList.map(video => `
                <div class="video-card">
                    <iframe src="${video.url}" allowfullscreen></iframe>
                    <div class="video-info">
                        <div class="video-title">${escapeHtml(video.title)}</div>
                    </div>
                </div>
            `).join('');
        }
    } else {
        videoContainer.innerHTML = `<p class="no-content">${translations[currentLanguage].noVideos}</p>`;
    }
}

function displayPdfs(pdfList) {
    const pdfViewer = document.getElementById('pdfViewer');
    
    if (pdfList.length > 0) {
        if (isAdmin) {
            pdfViewer.innerHTML = pdfList.map(pdf => `
                <div class="pdf-item">
                    <div class="pdf-header">
                        <h4>📄 ${escapeHtml(pdf.name)}</h4>
                        <span class="pdf-date">${pdf.uploadDate}</span>
                    </div>
                    <div class="pdf-info">
                        <small>💾 Размер: ${(pdf.size / 1024 / 1024).toFixed(2)} МБ</small>
                    </div>
                    <div class="pdf-actions">
                        <button onclick="downloadPdf('${pdf.data.replace(/'/g, "\\'")}', '${pdf.name.replace(/'/g, "\\'") }', '${pdf.originalFileName.replace(/'/g, "\\'")}')" class="btn btn-primary">${translations[currentLanguage].download}</button>
                        <button onclick="deletePdf(${pdf.id})" class="btn btn-danger">${translations[currentLanguage].deletePdf}</button>
                    </div>
                </div>
            `).join('');
        } else {
            pdfViewer.innerHTML = pdfList.map(pdf => `
                <div class="pdf-item">
                    <div class="pdf-header">
                        <h4>📄 ${escapeHtml(pdf.name)}</h4>
                    </div>
                    <div class="pdf-info">
                        <small>💾 Размер: ${(pdf.size / 1024 / 1024).toFixed(2)} МБ</small>
                    </div>
                    <div class="pdf-actions">
                        <button onclick="downloadPdf('${pdf.data.replace(/'/g, "\\'")}', '${pdf.name.replace(/'/g, "\\'") }', '${pdf.originalFileName.replace(/'/g, "\\'")}')" class="btn btn-primary">${translations[currentLanguage].download}</button>
                    </div>
                </div>
            `).join('');
        }
    } else {
        pdfViewer.innerHTML = `<p class="no-content">${translations[currentLanguage].noPdf}</p>`;
    }
}

function showAdminPanel() {
    displayVideos(videos);
    displayPdfs(pdfFiles);
}

function showUserPanel() {
    if (!isAuthenticated) {
        const videoContainer = document.getElementById('videosContainer');
        const pdfViewer = document.getElementById('pdfViewer');
        videoContainer.innerHTML = `<p class="no-content" style="color: white; font-size: 1.2em; text-align: center; padding: 50px 20px;">${translations[currentLanguage].pleaseLogin}</p>`;
        pdfViewer.innerHTML = `<p class="no-content">${translations[currentLanguage].pleaseLogin}</p>`;
        return;
    }

    displayVideos(videos);
    displayPdfs(pdfFiles);
}

function updateUI() {
    const elements = {
        'mainTitle': 'mainTitle',
        'adminTitle': 'adminTitle',
        'videoManageTitle': 'videoManageTitle',
        'pdfManageTitle': 'pdfManageTitle',
        'adminCode': 'adminCode',
        'videoTitle': 'videoTitle',
        'pdfName': 'pdfName',
        'searchInput': 'searchPlaceholder',
        'searchInputPdf': 'searchPdfPlaceholder',
        'addVideoBtn': 'addVideo',
        'uploadPdfBtn': 'uploadPdf',
        'videosTitle': 'videosTitle',
        'pdfTitle': 'pdfTitle',
        'footerText': 'footerText'
    };
    
    for (const [id, key] of Object.entries(elements)) {
        const el = document.getElementById(id);
        if (el) {
            if (el.tagName === 'INPUT') {
                el.placeholder = translations[currentLanguage][key];
            } else {
                el.textContent = translations[currentLanguage][key];
            }
        }
    }
}

function updateTimer() {
    const now = new Date();
    const locales = { az: 'az-AZ', ru: 'ru-RU', en: 'en-US' };
    const time = now.toLocaleString(locales[currentLanguage], { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
    document.getElementById('currentTime').textContent = time;
}

function escapeHtml(text) {
    if (!text) return '';
    const map = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'};
    return text.replace(/[&<>"']/g, m => map[m]);
}

// Инициализация
document.addEventListener('DOMContentLoaded', async function() {
    try {
        // Запрашиваем большое хранилище
        await requestPersistentStorage();
        
        await initDB();
        updateUI();
        setInterval(updateTimer, 1000);
        updateTimer();
        console.log('✅ Приложение готово!');
        console.log('🚀 Максимальное хранилище: 100 ГБ');
    } catch (error) {
        console.error('Ошибка инициализации:', error);
        alert('Ошибка при загрузке приложения. Обновите страницу.');
    }
});