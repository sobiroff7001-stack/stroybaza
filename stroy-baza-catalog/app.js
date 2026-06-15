// STROYBAZA.UZ - ILOVA LOGIKASI (KATALOG VA TAHRIRLASH REJIMI)

// ⚙️ SOZLAMALAR
const TELEGRAM_USERNAME = 'stroybaza_admin'; // Savol va murojaatlar boradigan Telegram profil
const IMAGE_FOLDER = 'images'; // Rasmlar joylashadigan papka nomi
const ADMIN_PASSWORD = 'stroy5555'; // Admin rejimiga kirish paroli

// 📂 LOYIHA HOLATI (STATE)
let isAdminMode = false;
let activeCategory = 'Barcha mahsulotlar';
let searchQuery = '';
let selectedProductForModal = null;
let allProducts = [];
let tempImagesList = [];

// ==========================================
// 1. MAHSULOTLARNI YUKLASH TIZIMI
// ==========================================

// Boshlang'ich mahsulotlarni massivga yig'ish (fayldan)
function getDefaultProducts() {
  const list = [];
  productsData.forEach(cat => {
    cat.items.forEach(item => {
      const images = Array.isArray(item.images)
        ? item.images
        : (item.image ? [item.image] : []);
      list.push({
        ...item,
        images: images,
        categoryName: cat.category
      });
    });
  });
  return list;
}

// Safely access localStorage
function safeGetLocalStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    console.error("localStorage read blocked:", e);
    return null;
  }
}

function safeSetLocalStorage(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.error("localStorage write failed:", e);
    return false;
  }
}

function safeRemoveLocalStorage(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (e) {
    console.error("localStorage remove failed:", e);
    return false;
  }
}

// O'zgarishlarni saqlash (faqat tahrirlangan mahsulotlarni saqlaymiz)
function saveProductsToStorage() {
  const defaultList = getDefaultProducts();
  const defaultMap = {};
  defaultList.forEach(dp => {
    defaultMap[dp.id] = dp;
  });

  const edits = {};
  allProducts.forEach(p => {
    const dp = defaultMap[p.id];
    if (dp) {
      // Boshlang'ich ma'lumotlar bilan solishtiramiz
      const isDifferent = 
        p.name !== dp.name ||
        p.size !== dp.size ||
        p.unit !== dp.unit ||
        p.priceValue !== dp.priceValue ||
        p.currency !== dp.currency ||
        JSON.stringify(p.images) !== JSON.stringify(dp.images);
      
      if (isDifferent) {
        edits[p.id] = {
          name: p.name,
          size: p.size,
          unit: p.unit,
          priceValue: p.priceValue,
          currency: p.currency,
          images: p.images,
          image: p.image
        };
      }
    }
  });

  const success = safeSetLocalStorage('stroybaza_products_edits', JSON.stringify(edits));
  if (success) {
    // Eskisini o'chirib yuboramiz xotirani bo'shatish uchun
    safeRemoveLocalStorage('stroybaza_products_db');
  } else {
    alert("Diqqat! Brauzer xotirasi to'lib qoldi. O'zgarishlar faqat vaqtincha saqlandi. Iltimos, sahifani yangilamasdan oldin yuqoridagi '💾 Yangi praysni yuklab olish (products.js)' tugmasi orqali faylni yuklab oling va serverga yuklang.");
  }
}

// Mahsulotlarni yuklash (LocalStoragedan yoki products.js faylidan)
function loadProductsData() {
  const defaultList = getDefaultProducts();
  const savedEdits = safeGetLocalStorage('stroybaza_products_edits');
  const savedDb = safeGetLocalStorage('stroybaza_products_db');
  
  let editsMap = {};

  if (savedEdits) {
    try {
      editsMap = JSON.parse(savedEdits);
    } catch (e) {
      console.error("Edits yuklashda xatolik:", e);
    }
  } else if (savedDb) {
    // Eski formatdan yangi formatga o'tkazish
    try {
      const savedList = JSON.parse(savedDb);
      savedList.forEach(p => {
        editsMap[p.id] = p;
      });
    } catch (e) {
      console.error("Eski DB yuklashda xatolik:", e);
    }
  }

  allProducts = defaultList.map(dp => {
    if (editsMap[dp.id]) {
      const sp = editsMap[dp.id];
      const images = Array.isArray(sp.images)
        ? sp.images
        : (sp.image ? [sp.image] : (dp.images || []));
      return {
        ...dp,
        ...sp,
        images: images
      };
    }
    return dp;
  });
}

// O'zgarishlarni saqlash
// Boshlang'ich yuklash
loadProductsData();

// ==========================================
// 2. FORMATLASH FUNKSIYALARI
// ==========================================

// Narxni chiroyli ko'rinishga keltirish
function formatPrice(value, currency) {
  if (value === null || value === undefined || value === '') {
    return `<span class="negotiable-color">Bog'laning</span>`;
  }
  
  if (currency === 'UZS') {
    return `<span class="UZS-color">${Number(value).toLocaleString('uz-UZ')} so'm</span>`;
  } else if (currency === 'USD') {
    return `<span class="USD-color">${value.toString().replace('.', ',')} $</span>`;
  }
  
  return value;
}

// Rasm topilmaganda fallback (SVG)
function getPlaceholderSVG() {
  return `
    <div class="image-placeholder">
      <svg class="placeholder-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
      <span class="placeholder-text">Rasm yuklanmagan</span>
    </div>
  `;
}

// Rasm o'lchamini o'zgartirish va 1080x1440 formatda kesish (Center Crop Cover)
function resizeAndCropImage(file, targetWidth = 1080, targetHeight = 1440) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = function(e) {
      const img = new Image();
      img.onload = function() {
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');

        const imgRatio = img.width / img.height;
        const targetRatio = targetWidth / targetHeight;
        
        let drawWidth, drawHeight, offsetX = 0, offsetY = 0;
        
        if (imgRatio > targetRatio) {
          drawHeight = targetHeight;
          drawWidth = targetHeight * imgRatio;
          offsetX = (targetWidth - drawWidth) / 2;
        } else {
          drawWidth = targetWidth;
          drawHeight = targetWidth / imgRatio;
          offsetY = (targetHeight - drawHeight) / 2;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

        // JPEG formatida 0.85 sifat bilan eksport qilish
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve(dataUrl);
      };
      img.onerror = function() {
        reject(new Error("Rasm yuklashda xatolik"));
      };
      img.src = e.target.result;
    };
    reader.onerror = function() {
      reject(new Error("Faylni o'qishda xatolik"));
    };
    reader.readAsDataURL(file);
  });
}

// ==========================================
// 3. DOM HODISALARI (DOM CONTENT LOADED)
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  // Sahifa elementlari
  const categoriesList = document.getElementById('categories-list');
  const productsGrid = document.getElementById('products-grid');
  const productsCountDisplay = document.getElementById('products-count-display');
  const activeCategoryDisplay = document.getElementById('active-category-display');
  const searchInput = document.getElementById('product-search');
  const clearSearchBtn = document.getElementById('clear-search');
  const searchStatusDisplay = document.getElementById('search-status-display');
  const searchQueryText = document.getElementById('search-query-text');
  const noProductsState = document.getElementById('no-products-state');
  const resetFiltersBtn = document.getElementById('reset-filters-btn');
  
  // Admin top bar va lock elementlari
  const adminControlBar = document.getElementById('admin-control-bar');
  const adminLockBtn = document.getElementById('admin-lock-btn');
  const lockIconLocked = document.getElementById('lock-icon-locked');
  const lockIconUnlocked = document.getElementById('lock-icon-unlocked');
  const adminExportBtn = document.getElementById('admin-export-btn');
  const adminResetBtn = document.getElementById('admin-reset-btn');
  
  // Parol modal elementlari
  const passwordModalBackdrop = document.getElementById('password-modal-backdrop');
  const closePasswordBtn = document.getElementById('close-password-btn');
  const submitPasswordBtn = document.getElementById('submit-password-btn');
  const adminPasswordInput = document.getElementById('admin-password-input');
  const passwordErrorMsg = document.getElementById('password-error-msg');
  
  // Mahsulot modal elementlari
  const productModalBackdrop = document.getElementById('product-modal-backdrop');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const modalProductImageBox = document.getElementById('modal-product-image-box');
  const modalViewMode = document.getElementById('modal-view-mode');
  const modalEditMode = document.getElementById('modal-edit-mode');
  
  // Modal View rejim elementlari
  const modalProductCategory = document.getElementById('modal-product-category');
  const modalProductName = document.getElementById('modal-product-name');
  const modalProductSize = document.getElementById('modal-product-size');
  const modalProductUnit = document.getElementById('modal-product-unit');
  const modalProductPrice = document.getElementById('modal-product-price');
  const modalCloseBtnBottom = document.getElementById('modal-close-btn-bottom');
  const modalInquireInstagram = document.getElementById('modal-inquire-instagram');
  const modalInquireTelegram = document.getElementById('modal-inquire-telegram');
  
  // Modal Edit rejim elementlari (Admin)
  const editProductName = document.getElementById('edit-product-name');
  const editProductSize = document.getElementById('edit-product-size');
  const editProductUnit = document.getElementById('edit-product-unit');
  const editProductPrice = document.getElementById('edit-product-price');
  const editProductCurrency = document.getElementById('edit-product-currency');
  const editProductImage = document.getElementById('edit-product-image');
  const modalSaveBtn = document.getElementById('modal-save-btn');
  const modalCancelBtn = document.getElementById('modal-cancel-btn');
  
  // Image selection elements
  const selectImageFileBtn = document.getElementById('select-image-file-btn');
  const editProductImageFile = document.getElementById('edit-product-image-file');

  // ==========================================
  // 4. ADMIN TIZIMI LOGIKASI
  // ==========================================

  // Admin rejimni yoqish / o'chirish
  function setAdminMode(active) {
    isAdminMode = active;
    if (active) {
      document.body.classList.add('admin-active');
      adminControlBar.style.display = 'block';
      lockIconLocked.style.display = 'none';
      lockIconUnlocked.style.display = 'block';
    } else {
      document.body.classList.remove('admin-active');
      adminControlBar.style.display = 'none';
      lockIconLocked.style.display = 'block';
      lockIconUnlocked.style.display = 'none';
    }
    // Kartochkalarni qayta render qilish (tahrirlash indikatorlari paydo bo'lishi uchun)
    filterAndRenderProducts();
  }

  // Lock tugmasi bosilganda
  adminLockBtn.addEventListener('click', () => {
    if (isAdminMode) {
      // Admin rejimdan chiqish
      setAdminMode(false);
    } else {
      // Parol so'rash modalini ochish
      adminPasswordInput.value = '';
      passwordErrorMsg.style.display = 'none';
      passwordModalBackdrop.classList.add('active');
      setTimeout(() => adminPasswordInput.focus(), 100);
    }
  });

  // Parol modalini yopish
  closePasswordBtn.addEventListener('click', () => {
    passwordModalBackdrop.classList.remove('active');
  });

  // Parolni yuborish
  function handlePasswordSubmit() {
    const password = adminPasswordInput.value;
    if (password === ADMIN_PASSWORD) {
      passwordModalBackdrop.classList.remove('active');
      setAdminMode(true);
    } else {
      passwordErrorMsg.style.display = 'block';
      adminPasswordInput.value = '';
      adminPasswordInput.focus();
    }
  }

  submitPasswordBtn.addEventListener('click', handlePasswordSubmit);
  adminPasswordInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handlePasswordSubmit();
  });

  // Asl holatga qaytarish (Reset)
  adminResetBtn.addEventListener('click', () => {
    if (confirm("Rostdan ham barcha tahrirlangan narxlar va nomlarni o'chirib, boshlang'ich prays holatiga qaytarmoqchimisiz?")) {
      safeRemoveLocalStorage('stroybaza_products_db');
      safeRemoveLocalStorage('stroybaza_products_edits');
      loadProductsData();
      filterAndRenderProducts();
      setAdminMode(false);
      alert("Sayt prays ma'lumotlari asl holatiga qaytarildi!");
    }
  });

  // Yangi praysni fayl sifatida yuklab olish (Eksport)
  adminExportBtn.addEventListener('click', () => {
    // allProducts'ni original categories va items tuzilishiga qayta guruhlash
    const categoriesMap = {};
    allProducts.forEach(p => {
      if (!categoriesMap[p.categoryName]) {
        categoriesMap[p.categoryName] = [];
      }
      categoriesMap[p.categoryName].push({
        id: p.id,
        name: p.name,
        size: p.size,
        unit: p.unit,
        priceValue: p.priceValue !== '' && p.priceValue !== null ? Number(p.priceValue) : null,
        currency: p.currency,
        image: p.images && p.images.length > 0 ? p.images[0] : (p.image || ''),
        images: p.images || []
      });
    });

    const exportedData = Object.keys(categoriesMap).map(catName => {
      return {
        category: catName,
        items: categoriesMap[catName]
      };
    });

    // products.js kodi matnini generatsiya qilish
    const fileContent = `// STROYBAZA.UZ - MAHSULOTLAR MA'LUMOTLAR BAZASI
// Yangilangan sana: ${new Date().toLocaleDateString('uz-UZ')}
//
// ⚠️ ASSALOMU ALEYKUM! MAHSULOT NARXLARI YOKI RASM NOMLARINI O'ZGARTIRISH UCHUN QUYIDAGI QOIDALARGA AMAL QILING:
//
// 1. Narxni o'zgartirish: "priceValue" qarshisidagi sonni o'zgartiring (Masalan: priceValue: 45000). Narxi yo'qlar uchun priceValue: null qoldiring.
// 2. Valyutani tanlash: "currency" qiymatini faqat "UZS" yoki "USD" deb yozing.
// 3. Rasm nomini o'zgartirish: "image" qarshisidagi rasm nomini o'zgartiring (Masalan: image: "sement.jpg").
// 4. Rasmlarni "images" degan alohida papka ochib, o'sha yerga tashlaysiz. Sayt ularni o'sha papkadan qidiradi.

const productsData = ${JSON.stringify(exportedData, null, 2)};

// Node.js muhitida ishlashi uchun
if (typeof module !== 'undefined' && module.exports) {
  module.exports = productsData;
}
`;

    // Blob yaratib fayl ko'rinishida yuklab berish
    const blob = new Blob([fileContent], { type: 'application/javascript;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "products.js");
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    alert("Yangi 'products.js' fayli yuklandi! Uni loyiha papkasidagi eski 'products.js' fayli o'rniga tashlab qo'ying.");
  });

  // ==========================================
  // 5. TOIFALAR (CATEGORIES) LOGIKASI
  // ==========================================
  function renderCategories() {
    categoriesList.innerHTML = '';
    
    // "Barcha mahsulotlar"
    const allBtn = document.createElement('button');
    allBtn.className = `category-tag ${activeCategory === 'Barcha mahsulotlar' ? 'active' : ''}`;
    allBtn.textContent = 'Barcha mahsulotlar';
    allBtn.addEventListener('click', () => selectCategory('Barcha mahsulotlar'));
    categoriesList.appendChild(allBtn);
    
    // Boshqa toifalar
    const uniqueCategories = [...new Set(allProducts.map(p => p.categoryName))];
    uniqueCategories.forEach(catName => {
      const btn = document.createElement('button');
      btn.className = `category-tag ${activeCategory === catName ? 'active' : ''}`;
      btn.textContent = catName;
      btn.addEventListener('click', () => selectCategory(catName));
      categoriesList.appendChild(btn);
    });
  }

  function selectCategory(categoryName) {
    activeCategory = categoryName;
    renderCategories();
    filterAndRenderProducts();
  }

  // ==========================================
  // 6. MAHSULOTLAR FILTRI VA RENDERING
  // ==========================================
  function filterAndRenderProducts() {
    let filtered = allProducts;
    
    if (activeCategory !== 'Barcha mahsulotlar') {
      filtered = filtered.filter(p => p.categoryName === activeCategory);
      activeCategoryDisplay.textContent = activeCategory;
    } else {
      activeCategoryDisplay.textContent = 'Barcha mahsulotlar';
    }
    
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(p => p.name.toLowerCase().includes(query));
      searchStatusDisplay.style.display = 'block';
      searchQueryText.textContent = `"${searchQuery}"`;
    } else {
      searchStatusDisplay.style.display = 'none';
    }
    
    productsCountDisplay.textContent = `${filtered.length} ta mahsulot`;
    
    if (filtered.length === 0) {
      productsGrid.style.display = 'none';
      noProductsState.style.display = 'block';
    } else {
      productsGrid.style.display = 'grid';
      noProductsState.style.display = 'none';
      renderProductCards(filtered);
    }
  }

  function renderProductCards(products) {
    productsGrid.innerHTML = '';
    
    products.forEach(p => {
      const card = document.createElement('article');
      card.className = 'product-card';
      
      let specsHTML = '';
      if (p.size && p.size !== '--') {
        specsHTML += `<span class="spec-pill">${p.size}</span>`;
      }
      if (p.unit) {
        specsHTML += `<span class="spec-pill">${p.unit}</span>`;
      }
      
      let imgSrc = '';
      if (p.images && p.images.length > 0 && typeof p.images[0] === 'string') {
        const firstImg = p.images[0];
        imgSrc = firstImg.startsWith('data:') ? firstImg : `${IMAGE_FOLDER}/${firstImg}`;
      } else {
        imgSrc = p.localImageData ? p.localImageData : (p.image ? `${IMAGE_FOLDER}/${p.image}` : '');
      }
      card.innerHTML = `
        <div class="product-image-box" data-id="${p.id}">
          <span class="card-category-badge">${p.categoryName}</span>
          <img src="${imgSrc}" alt="${p.name}" loading="lazy" class="product-img">
        </div>
        <div class="product-card-details" data-id="${p.id}">
          <h3 class="product-card-title">${p.name}</h3>
          <div class="product-card-specs">
            ${specsHTML}
          </div>
          <div class="card-footer">
            <div class="price-container">
              <span class="price-label-card">Narxi</span>
              <span class="price-value-card">${formatPrice(p.priceValue, p.currency)}</span>
            </div>
          </div>
        </div>
      `;
      
      // Rasm fallback
      const imgElement = card.querySelector('.product-img');
      if (imgElement) {
        imgElement.onerror = function() {
          const parent = this.parentElement;
          if (parent) {
            parent.innerHTML = `
              <span class="card-category-badge">${p.categoryName}</span>
              ${getPlaceholderSVG()}
            `;
          }
        };
      }
      
      // Oynani ochish hodisasi (butun kartochkani bosganda)
      card.addEventListener('click', () => {
        openProductModal(p.id);
      });
      
      productsGrid.appendChild(card);
    });
  }

  // ==========================================
  // 7. QIDIRUV ELEMENTLARI
  // ==========================================
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    if (searchQuery.trim() !== '') {
      clearSearchBtn.style.display = 'block';
    } else {
      clearSearchBtn.style.display = 'none';
    }
    filterAndRenderProducts();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    filterAndRenderProducts();
    searchInput.focus();
  });

  resetFiltersBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    activeCategory = 'Barcha mahsulotlar';
    renderCategories();
    filterAndRenderProducts();
  });

  // Mavjud rasmlarni galereya ko'rinishida chiqarish
  function populateGalleryPicker(selectedImage) {
    const pickerGrid = document.getElementById('gallery-picker-grid');
    if (!pickerGrid) return;
    
    pickerGrid.innerHTML = '';
    
    // Barcha mahsulotlardan takrorlanmas rasm nomlarini yig'ish (base64 larni istisno qilamiz)
    const uniqueImages = [...new Set(allProducts
      .map(p => p.image)
      .filter(img => img && !img.startsWith('data:'))
    )];
    
    uniqueImages.forEach(imgName => {
      const item = document.createElement('div');
      item.className = `gallery-picker-item ${selectedImage === imgName ? 'active' : ''}`;
      item.dataset.image = imgName;
      
      const imgSrc = `${IMAGE_FOLDER}/${imgName}`;
      item.innerHTML = `<img src="${imgSrc}" alt="${imgName}" loading="lazy">`;
      
      const imgEl = item.querySelector('img');
      imgEl.onerror = function() {
        item.innerHTML = `
          <div class="placeholder-mini">
            <span>${imgName}</span>
          </div>
        `;
      };
      
      item.addEventListener('click', () => {
        if (tempImagesList.length >= 30) {
          alert("Maksimum 30 ta rasm qo'shish mumkin!");
          return;
        }
        
        tempImagesList.push(imgName);
        renderEditImagesGrid();
        updateAdminImagePreview();
        
        item.classList.add('active');
        setTimeout(() => item.classList.remove('active'), 500);
      });
      
      pickerGrid.appendChild(item);
    });
  }

  // Multi-image helper functions
  function renderProductSlideshow(images, productName) {
    if (!images || images.length === 0) {
      modalProductImageBox.classList.remove('has-slideshow');
      modalProductImageBox.innerHTML = getPlaceholderSVG();
      return;
    }
    
    if (images.length === 1) {
      modalProductImageBox.classList.remove('has-slideshow');
      const firstImg = images[0];
      const imgSrc = (typeof firstImg === 'string' && firstImg.startsWith('data:')) ? firstImg : `${IMAGE_FOLDER}/${firstImg || ''}`;
      modalProductImageBox.innerHTML = `<img src="${imgSrc}" alt="${productName}" class="modal-product-img">`;
      const modalImg = modalProductImageBox.querySelector('.modal-product-img');
      if (modalImg) {
        modalImg.onerror = function() {
          modalProductImageBox.innerHTML = getPlaceholderSVG();
        };
      }
      return;
    }
    
    let slidesHTML = '';
    let dotsHTML = '';
    let thumbsHTML = '';
    
    images.forEach((img, index) => {
      const imgSrc = (typeof img === 'string' && img.startsWith('data:')) ? img : `${IMAGE_FOLDER}/${img || ''}`;
      slidesHTML += `<img src="${imgSrc}" alt="${productName} - ${index + 1}" class="slide-img ${index === 0 ? 'active' : ''}">`;
      dotsHTML += `<span class="slideshow-dot ${index === 0 ? 'active' : ''}" data-index="${index}"></span>`;
      thumbsHTML += `
        <div class="slideshow-thumb ${index === 0 ? 'active' : ''}" data-index="${index}">
          <img src="${imgSrc}" alt="Thumbnail ${index + 1}">
        </div>
      `;
    });
    
    modalProductImageBox.classList.add('has-slideshow');
    modalProductImageBox.innerHTML = `
      <div class="modal-image-wrapper">
        <div class="slideshow-container">
          ${slidesHTML}
          <button class="slide-arrow prev">&lsaquo;</button>
          <button class="slide-arrow next">&rsaquo;</button>
        </div>
        <div class="slideshow-controls-bottom">
          <div class="slideshow-dots">
            ${dotsHTML}
          </div>
          <div class="slideshow-thumbnails">
            ${thumbsHTML}
          </div>
        </div>
      </div>
    `;
    
    let activeIndex = 0;
    const slideImgs = modalProductImageBox.querySelectorAll('.slide-img');
    const dots = modalProductImageBox.querySelectorAll('.slideshow-dot');
    const thumbs = modalProductImageBox.querySelectorAll('.slideshow-thumb');
    const prevBtn = modalProductImageBox.querySelector('.slide-arrow.prev');
    const nextBtn = modalProductImageBox.querySelector('.slide-arrow.next');
    
    function showSlide(index) {
      if (index < 0) index = images.length - 1;
      if (index >= images.length) index = 0;
      
      activeIndex = index;
      
      slideImgs.forEach((img, idx) => img.classList.toggle('active', idx === activeIndex));
      dots.forEach((dot, idx) => dot.classList.toggle('active', idx === activeIndex));
      thumbs.forEach((thumb, idx) => {
        thumb.classList.toggle('active', idx === activeIndex);
        if (idx === activeIndex) {
          thumb.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
      });
    }
    
    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showSlide(activeIndex - 1);
    });
    
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showSlide(activeIndex + 1);
    });
    
    dots.forEach(dot => {
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        showSlide(parseInt(dot.dataset.index));
      });
    });
    
    thumbs.forEach(thumb => {
      thumb.addEventListener('click', (e) => {
        e.stopPropagation();
        showSlide(parseInt(thumb.dataset.index));
      });
    });
  }

  function renderEditImagesGrid() {
    const gridContainer = document.getElementById('edit-images-grid');
    if (!gridContainer) return;
    
    gridContainer.innerHTML = '';
    
    tempImagesList.forEach((img, index) => {
      const card = document.createElement('div');
      card.className = 'edit-image-card';
      
      const imgSrc = (typeof img === 'string' && img.startsWith('data:')) ? img : `${IMAGE_FOLDER}/${img || ''}`;
      card.innerHTML = `
        <img src="${imgSrc}" alt="Image ${index + 1}">
        <button type="button" class="delete-image-btn" data-index="${index}">&times;</button>
      `;
      
      const imgEl = card.querySelector('img');
      imgEl.onerror = function() {
        card.innerHTML = `
          <div style="font-size: 8px; color: var(--text-light); text-align: center; display: flex; align-items: center; justify-content: center; height: 100%; word-break: break-all; padding: 4px;">
            ${img}
          </div>
          <button type="button" class="delete-image-btn" data-index="${index}">&times;</button>
        `;
        card.querySelector('.delete-image-btn').addEventListener('click', () => {
          tempImagesList.splice(index, 1);
          renderEditImagesGrid();
          updateAdminImagePreview();
        });
      };
      
      card.querySelector('.delete-image-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        tempImagesList.splice(index, 1);
        renderEditImagesGrid();
        updateAdminImagePreview();
      });
      
      gridContainer.appendChild(card);
    });
    
    if (tempImagesList.length < 30) {
      const addCard = document.createElement('div');
      addCard.className = 'add-image-card';
      addCard.innerHTML = `
        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        <span>Rasm qo'shish</span>
      `;
      addCard.addEventListener('click', () => {
        editProductImageFile.click();
      });
      gridContainer.appendChild(addCard);
    }
  }

  function updateAdminImagePreview() {
    modalProductImageBox.classList.remove('has-slideshow');
    if (tempImagesList.length > 0) {
      const firstImg = tempImagesList[0];
      const imgSrc = (typeof firstImg === 'string' && firstImg.startsWith('data:')) ? firstImg : `${IMAGE_FOLDER}/${firstImg || ''}`;
      modalProductImageBox.innerHTML = `<img src="${imgSrc}" alt="Preview" class="modal-product-img">`;
      const modalImg = modalProductImageBox.querySelector('.modal-product-img');
      if (modalImg) {
        modalImg.onerror = function() {
          modalProductImageBox.innerHTML = getPlaceholderSVG();
        };
      }
    } else {
      modalProductImageBox.innerHTML = getPlaceholderSVG();
    }
  }

  // ==========================================
  // 8. MODAL OYNA BOSHQARUVI (TAHRIRLASH VA BOG'LANISH)
  // ==========================================
  function openProductModal(productId) {
    const p = allProducts.find(p => p.id === productId);
    if (!p) return;
    
    selectedProductForModal = p;
    tempLocalImageData = null;
    
    if (isAdminMode) {
      // ADMIN TAHRIRLASH REJIMI
      modalViewMode.style.display = 'none';
      modalEditMode.style.display = 'block';
      
      // Formani hozirgi qiymatlar bilan to'ldirish
      editProductName.value = p.name || '';
      editProductSize.value = p.size || '';
      editProductUnit.value = p.unit || '';
      editProductPrice.value = p.priceValue !== null ? p.priceValue : '';
      editProductCurrency.value = p.currency || 'UZS';
      editProductImage.value = p.image || '';
      
      tempImagesList = [...(p.images || [])];
      updateAdminImagePreview();
      renderEditImagesGrid();
      
      // Galereyani to'ldirish
      populateGalleryPicker(p.image);
    } else {
      // ODDIY FOYDALANUVChI KO'RISH REJIMI
      modalViewMode.style.display = 'block';
      modalEditMode.style.display = 'none';
      
      renderProductSlideshow(p.images || [], p.name);
      
      modalProductCategory.textContent = p.categoryName;
      modalProductName.textContent = p.name;
      modalProductSize.textContent = p.size || '--';
      modalProductUnit.textContent = p.unit || '--';
      modalProductPrice.innerHTML = formatPrice(p.priceValue, p.currency);
      
      // Telegram havolasini sozlash
      const priceText = p.priceValue !== null 
        ? `${p.priceValue.toLocaleString('uz-UZ')} ${p.currency}` 
        : "Kelishilgan / Narxini so'rash";
        
      const message = `Assalomu alaykum! stroybaza.uz saytidan mana shu mahsulot haqida ma'lumot olmoqchi edim:\n\n` +
                      `📌 *Mahsulot:* ${p.name}\n` +
                      `📐 *O'lchami:* ${p.size || '--'}\n` +
                      `📦 *Birligi:* ${p.unit || 'dona'}\n` +
                      `💵 *Katalogdagi narxi:* ${priceText}`;
                      
      const telegramUrl = `https://t.me/${TELEGRAM_USERNAME}?text=${encodeURIComponent(message)}`;
      if (modalInquireTelegram) {
        modalInquireTelegram.setAttribute('href', telegramUrl);
      }
    }
    
    productModalBackdrop.classList.add('active');
    document.body.classList.add('modal-open');
  }

  function closeProductModal() {
    productModalBackdrop.classList.remove('active');
    document.body.classList.remove('modal-open');
    selectedProductForModal = null;
  }

  // Rasm tanlash tugmalari hodisalari (Admin rejimda)
  selectImageFileBtn.addEventListener('click', () => {
    editProductImageFile.click();
  });

  modalProductImageBox.addEventListener('click', () => {
    if (isAdminMode) {
      editProductImageFile.click();
    }
  });

  // Yangi rasm fayli tanlanganda preview va nomini saqlash
  let tempLocalImageData = null;
  
  editProductImageFile.addEventListener('change', async function() {
    const files = Array.from(this.files);
    if (files.length === 0) return;
    
    // Spinner
    modalProductImageBox.innerHTML = `
      <div class="image-placeholder">
        <div class="loading-spinner"></div>
        <span class="placeholder-text" style="margin-top: 8px;">Ishlov berilmoqda...</span>
      </div>
    `;
    
    for (const file of files) {
      if (tempImagesList.length >= 30) {
        alert("Maksimum 30 ta rasm qo'shish mumkin!");
        break;
      }
      try {
        const processedDataUrl = await resizeAndCropImage(file, 1080, 1440);
        tempImagesList.push(processedDataUrl);
      } catch (err) {
        alert(`${file.name} rasmini yuklashda xatolik yuz berdi: ` + err.message);
      }
    }
    
    this.value = '';
    
    renderEditImagesGrid();
    updateAdminImagePreview();
  });

  // Tahrirlashni saqlash (Admin)
  modalSaveBtn.addEventListener('click', () => {
    if (selectedProductForModal) {
      const updatedPrice = editProductPrice.value.trim();
      
      // Ma'lumotlarni yangilash
      selectedProductForModal.name = editProductName.value.trim();
      selectedProductForModal.size = editProductSize.value.trim();
      selectedProductForModal.unit = editProductUnit.value.trim();
      selectedProductForModal.priceValue = updatedPrice !== '' ? Number(updatedPrice) : null;
      selectedProductForModal.currency = editProductCurrency.value;
      
      selectedProductForModal.images = [...tempImagesList];
      selectedProductForModal.image = tempImagesList[0] || '';
      selectedProductForModal.localImageData = null;
      
      // Xotirada saqlash va qayta render qilish
      saveProductsToStorage();
      filterAndRenderProducts();
      closeProductModal();
    }
  });

  // Tahrirlashni bekor qilish
  modalCancelBtn.addEventListener('click', () => {
    tempLocalImageData = null;
    closeProductModal();
  });
  
  closeModalBtn.addEventListener('click', () => {
    tempLocalImageData = null;
    closeProductModal();
  });
  
  modalCloseBtnBottom.addEventListener('click', () => {
    tempLocalImageData = null;
    closeProductModal();
  });
  
  productModalBackdrop.addEventListener('click', (e) => {
    if (e.target === productModalBackdrop) {
      tempLocalImageData = null;
      closeProductModal();
    }
  });

  // Boshlang'ich render
  renderCategories();
  filterAndRenderProducts();
});
