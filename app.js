let products = [];
let currentView = 'home';
let currentCategory = 'home';
let selectedProductId = null;
let searchQuery = '';
let activeFilters = {
    discount: [],
    price: [],
    rating: []
};

const homePage = document.getElementById('homePage');
const detailPage = document.getElementById('detailPage');
const productCards = document.getElementById('productCards');
const productDetail = document.getElementById('productDetail');
const homeBtn = document.getElementById('homeBtn');
const appTitle = document.getElementById('appTitle');
const minSlider = document.getElementById("minPrice");
const maxSlider = document.getElementById("maxPrice");
const minPriceValue = document.getElementById("minPriceValue");
const maxPriceValue = document.getElementById("maxPriceValue");
const searchInput = document.getElementById("searchInput");
const cartBtn = document.getElementById('cartBtn');
const cartPage = document.getElementById('cartPage');
const cartContent = document.getElementById('cartContent');
const cartCountBadge = document.getElementById('cart-count');

// cart state
let cart = [];
function loadCart() {
    try {
        const raw = localStorage.getItem('cart');
        cart = raw ? JSON.parse(raw) : [];
    } catch (e) {
        cart = [];
    }
}
function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
}
function findCartItem(productId) {
    return cart.find(i => i.id === productId);
}
function addToCart(productId, qty) {
    const id = Number(productId);
    const existing = findCartItem(id);
    if (existing) {
        existing.qty = Math.min(qty, 999);
    } else {
        cart.push({ id, qty });
    }
    saveCart();
    updateCartCount();
}
function updateCartItem(productId, qty) {
    const id = Number(productId);
    const existing = findCartItem(id);
    if (!existing) return;
    existing.qty = qty;
    if (existing.qty <= 0) {
        cart = cart.filter(i => i.id !== id);
    }
    saveCart();
    updateCartCount();
}
function clearCart() {
    cart = [];
    saveCart();
    updateCartCount();
}

function updateCartCount() {
    if (cartCountBadge) {
        cartCountBadge.textContent = cart.length;
    }
}

if (cartBtn) cartBtn.addEventListener('click', (e) => { e.stopPropagation(); loadCart(); renderCartPage(); showCartPage(); });

if (homeBtn) homeBtn.addEventListener('click', backToCategory);
if (appTitle) {
    appTitle.addEventListener('click', showCategory.bind(null, 'home'));
    appTitle.style.cursor = 'pointer';
}
if (searchInput) searchInput.addEventListener('input', handleSearch);

async function loadProducts() {
    try {
        const response = await fetch('/products.json');
        if (!response.ok) {
            throw new Error('Network response was not ok: ' + response.status);
        }
        const data = await response.json();
        products = data.products || [];
        const initCategory = window.location.pathname.split('/')[1] || 'home';
        loadCart();
        updateCartCount();
        showCategory(initCategory);
        try { history.replaceState({ category: initCategory }, '', initCategory === 'home' ? '/' : `/${initCategory}/`); } catch (e) {}
        attachFilterListeners();
        initCategoryLinks();
    } catch (error) {
        console.error('Error loading products:', error);
        showError();
    }
}

function parseCategoryFromHref(href) {
    try {
        const url = new URL(href, window.location.origin);
        const parts = url.pathname.split('/').filter(Boolean);
        return parts[0] || 'home';
    } catch (e) {
        const parts = (href || '/').split('/').filter(Boolean);
        return parts[0] || 'home';
    }
}

function initCategoryLinks() {
    const links = document.querySelectorAll('.category-link');
    if (!links || links.length === 0) return;
    links.forEach(a => {
        a.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const href = a.getAttribute('href') || '/';
            const category = parseCategoryFromHref(href);
            const newPath = category === 'home' ? '/' : `/${category}/`;
            if (window.location.pathname !== newPath) {
                history.pushState({ category }, '', newPath);
            }
            showCategory(category);
        });
    });
}

// update UI when user navigates with browser back/forward
window.addEventListener('popstate', (e) => {
    const category = (e.state && e.state.category) || window.location.pathname.split('/')[1] || 'home';
    showCategory(category);
});
function showError() {
    productCards.innerHTML = '<p style="grid-column: 1/-1; text-align: center; padding: 40px; color: #e74c3c; font-weight: bold;">Error loading products. Please ensure products.json is in the same folder as index.html</p>';
}
// Category
function showCategory(category) {
    currentCategory = category;
    currentView = 'category';
    if (homePage) homePage.style.display = 'flex';
    if (detailPage) detailPage.style.display = 'none';
    if (cartPage) cartPage.style.display = 'none';
    homeBtn.style.display = 'none';
    displayProducts(category);
}

function handleSearch() {
    searchQuery = searchInput.value;
    displayProducts(currentCategory);
}

function setupQuantityHandlers() {
        productCards.addEventListener('click', (e) => {
                const target = e.target;
            if (target.classList.contains('minus') || target.classList.contains('plus')) {
                        const container = target.closest('.quantity');
                        if (!container) return;
                        const inputBox = container.querySelector('.input-box');
                        if (!inputBox) return;
                        let value = parseInt(inputBox.value) || 1;
                        const max = parseInt(inputBox.max) || 999;
                        if (target.classList.contains('minus')) {
                                value = Math.max(1, value - 1);
                        } else {
                                value = Math.min(max, value + 1);
                        }
                        inputBox.value = value;
            } else if (target.classList.contains('add-to-cart')) {
                const id = target.dataset.id;
                const container = target.closest('.product-card');
                let qty = 1;
                if (container) {
                    const q = container.querySelector('.input-box');
                    if (q) qty = parseInt(q.value) || 1;
                }
                addToCart(id, qty);
                
                target.classList.add('added-to-cart');
                const originalText = target.textContent;
                target.textContent = '✓ Added!';
                setTimeout(() => {
                    target.classList.remove('added-to-cart');
                    target.textContent = originalText;
                }, 2000);
                
                loadCart();
                renderCartPage();
            }
        });
        productCards.addEventListener('input', (e) => {
                const target = e.target;
                if (target.classList.contains('input-box')) {
                        let value = parseInt(target.value);
                        if (isNaN(value) || value < 1) value = 1;
                        const max = parseInt(target.max) || 999;
                        if (value > max) value = max;
                        target.value = value;
                }
        });
}
setupQuantityHandlers();


//  Products on category basis
function displayProducts(category) {
    productCards.innerHTML = '';
    let filteredProducts = products;
    if (category !== 'home') {
        filteredProducts = products.filter(product => 
            product.category && product.category.toLowerCase() === category.toLowerCase()
        );
    }
    if (searchQuery.trim() !== '') {
        filteredProducts = filteredProducts.filter(product => 
            product.title.toLowerCase().startsWith(searchQuery.toLowerCase())
        );
    }
    
    if (typeof filterProducts === 'function') {
        filteredProducts = filterProducts(filteredProducts);
    }
    if (filteredProducts.length === 0) {
        productCards.innerHTML = '<p style="grid-column: 1/-1; text-align: center; padding: 40px; color: #666;">No products found in this category.</p>';
        return;
    }
    if (activeFilters.price.length === 2) {
        const [minPrice, maxPrice] = activeFilters.price;
        filteredProducts = filteredProducts.filter(product =>
        product.price >= minPrice && product.price <= maxPrice
        );
    }
    filteredProducts.forEach(product => {
        const card = document.createElement('div');
        card.className = 'product-card';
        const cartItem = findCartItem(product.id);
        const displayQty = cartItem ? cartItem.qty : 1;
        
        card.innerHTML = `
            <div class="image-container">
                <img src="${product.thumbnail}" class="product-image" onerror="this.src='https://via.placeholder.com/250x200?text=${encodeURIComponent(product.category)}'">
                <div class="action-buttons">
                    <button class="like-btn" aria-label="Like" data-liked="false">❤️</button>
                    <button class="share-btn" aria-label="Share">↗️</button>
                </div>
            </div>
            <div class="product-info">
                <div class="product-header">
                  <div class="product-category">${product.category}</div>
                  <div class="quantity">
                    <button class="minus" aria-label="Decrease">&minus;</button>
                    <input type="number" class="input-box" value="${displayQty}" min="1" max="20">
                    <button class="plus" aria-label="Increase">&plus;</button>
                  </div>
                </div>
                <div class="product-title">${product.title}</div>
                <div class="product-price-section">
                    <span class="product-price">$${product.price.toFixed(0)}</span>
                    <span class="product-discount">${product.discountPercentage.toFixed(0)}% OFF</span>
                </div>
                                <div class="product-footer">
                                    <div class="product-rating">⭐ ${product.rating.toFixed(1)}</div>
                                    <button class="add-to-cart" data-id="${product.id}">Add to Cart</button>
                                </div>
            </div>
        `;
        card.addEventListener('click', (e) => {
            if (e.target.closest('.quantity')) return; 
            if (e.target.closest('.add-to-cart')) return;
            if (e.target.closest('.like-btn')) return;
            if (e.target.closest('.share-btn')) return;
            showProductDetail(product.id);
        });

        // Like button handler
        const likeBtn = card.querySelector('.like-btn');
        likeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isLiked = likeBtn.dataset.liked === 'true';
            if (isLiked) {
                likeBtn.style.color = '';
                likeBtn.dataset.liked = 'false';
            } else {
                likeBtn.style.color = 'red';
                likeBtn.dataset.liked = 'true';
            }
        });

        // Share button handler
        const shareBtn = card.querySelector('.share-btn');
        shareBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (navigator.share) {
                navigator.share({
                    title: product.title,
                    text: `Check out this product: ${product.title}`,
                    url: window.location.href
                }).catch(err => console.log('Share failed:', err));
            } else {
                alert(`Share: ${product.title}`);
            }
        });

        productCards.appendChild(card);
    });
}
//Detail Page
function showProductDetail(productId) {
    selectedProductId = productId;
    const product = products.find(p => p.id === productId);
    if (!product) return;
    productDetail.innerHTML = `
        <div class="detail-header">
            <div>
                <img src="${product.images[0]}" alt="${product.title}" class="detail-image" onerror="this.src='https://via.placeholder.com/300x400?text=${encodeURIComponent(product.title)}'">
            </div>
            <div class="detail-info">
                <div class="category">${product.category}</div>
                <h1>${product.title}</h1>
                <p class="description">${product.description}</p>
                <div class="detail-specs">
                    <div class="spec-item">
                        <div class="spec-label">Price</div>
                        <div class="spec-value">$${product.price.toFixed(2)}</div>
                    </div>
                    <div class="spec-item">
                        <div class="spec-label">Discount</div>
                        <div class="spec-value">${product.discountPercentage.toFixed(1)}%</div>
                    </div>
                    <div class="spec-item">
                        <div class="spec-label">Rating</div>
                        <div class="spec-value">⭐ ${product.rating.toFixed(1)}</div>
                    </div>
                    <div class="spec-item">
                        <div class="spec-label">Stock</div>
                        <div class="spec-value">${product.stock} units</div>
                    </div>
                    <div class="spec-item">
                        <div class="spec-label">Brand</div>
                        <div class="spec-value">${product.brand}</div>
                    </div>
                    <div class="spec-item">
                        <div class="spec-label">SKU</div>
                        <div class="spec-value">${product.sku}</div>
                    </div>
                </div>
            </div>
        </div>
        <div class="detail-section">
            <h3>Additional Information</h3>
            <div class="spec-row">
                <div class="spec-row-label">Weight:</div>
                <div class="spec-row-value">${product.weight} g</div>
            </div>
            <div class="spec-row">
                <div class="spec-row-label">Dimensions:</div>
                <div class="spec-row-value">W: ${product.dimensions.width} × H: ${product.dimensions.height} × D: ${product.dimensions.depth}</div>
            </div>
            <div class="spec-row">
                <div class="spec-row-label">Availability:</div>
                <div class="spec-row-value">${product.availabilityStatus}</div>
            </div>
            <div class="spec-row">
                <div class="spec-row-label">Warranty:</div>
                <div class="spec-row-value">${product.warrantyInformation}</div>
            </div>
            <div class="spec-row">
                <div class="spec-row-label">Shipping:</div>
                <div class="spec-row-value">${product.shippingInformation}</div>
            </div>
            <div class="spec-row">
                <div class="spec-row-label">Return Policy:</div>
                <div class="spec-row-value">${product.returnPolicy}</div>
            </div>
            <div class="spec-row">
                <div class="spec-row-label">Min. Order Qty:</div>
                <div class="spec-row-value">${product.minimumOrderQuantity}</div>
            </div>
        </div>
        <div class="detail-section">
            <h3>Customer Reviews</h3>
            ${product.reviews && product.reviews.length > 0 ? product.reviews.map(review => `
                <div class="spec-row">
                    <div style="flex: 1;">
                        <strong>${review.reviewerName}</strong> - ⭐ ${review.rating}
                        <p style="color: #666; margin-top: 5px;">${review.comment}</p>
                        <small style="color: #999;">${new Date(review.date).toLocaleDateString()}</small>
                    </div>
                </div>
            `).join('') : '<p style="color: #999;">No reviews available.</p>'}
        </div>
    `;
    showDetailPage();
}
// detail Page
function showDetailPage() {
    currentView = 'detail';
    homePage.style.display = 'none';
    detailPage.style.display = 'block';
   // homeBtn.style.display = 'inline-block';
}
function backToCategory() {
    currentView = 'category';
    homePage.style.display = 'flex';
    detailPage.style.display = 'none';
    homeBtn.style.display = 'none';
}
//  Home Page
function showHomePage() {
    currentView = 'home';
    currentCategory = 'home';
    homePage.style.display = 'flex';
    detailPage.style.display = 'none';
    homeBtn.style.display = 'none';
    displayProducts('home');
}
function attachFilterListeners() {
    const inputs = document.querySelectorAll('.filter-input');
    if (inputs && inputs.length) {
        inputs.forEach(checkbox => {
            checkbox.addEventListener('change', onFilterChange);
        });
    }
}
function onFilterChange() {
    activeFilters = { discount: [], price: [], rating: [] };
    document.querySelectorAll('.filter-input:checked').forEach(cb => {
        const type = cb.name;
        const val = parseFloat(cb.value);
        if (!Number.isNaN(val) && activeFilters[type]) activeFilters[type].push(val);
    });
    displayProducts(currentCategory);
}
function filterProducts(productsToFilter) {
    return productsToFilter.filter(product => {
        if (activeFilters.discount.length > 0) {
            const minDiscount = Math.min(...activeFilters.discount);
            if (product.discountPercentage < minDiscount) return false; 
        }
        if (activeFilters.price.length > 0) {
            const maxPrice = Math.max(...activeFilters.price);
            if (product.price > maxPrice) return false;
        }
        if (activeFilters.rating.length > 0) {
            const minRating = Math.min(...activeFilters.rating);
            if (product.rating < minRating) return false; 
        }
        return true;
    });
}

function updatePriceRange() {
    let minVal = parseInt(minSlider.value);
    let maxVal = parseInt(maxSlider.value);
    if (minVal > maxVal) {
        minVal = maxVal;
        minSlider.value = minVal;
    }
    minPriceValue.textContent = minVal;
    maxPriceValue.textContent = maxVal;
    activeFilters.price = [minVal, maxVal];
    const minPercent = (minVal / 2500) * 100;
    const maxPercent = (maxVal / 2500) * 100;
    const gradient = `linear-gradient(to right, black 0%, black ${minPercent}%, white ${minPercent}%, white ${maxPercent}%, black ${maxPercent}%, black 100%)`;
    minSlider.style.background = gradient;
    maxSlider.style.background = gradient;
    
    displayProducts(currentCategory);
}

minSlider.addEventListener("input", updatePriceRange);
maxSlider.addEventListener("input", updatePriceRange);

window.addEventListener('DOMContentLoaded', loadProducts);

function renderCartPage() {
    if (!cartContent) return;
    if (!cart || cart.length === 0) {
        cartContent.innerHTML = '<div class="cart-empty">Your cart is empty.</div>';
        return;
    }
    const rows = cart.map(item => {
        const p = products.find(pp => pp.id === item.id) || {};
        return `
            <div class="cart-item" data-id="${item.id}">
                <img src="${p.thumbnail || ''}" onerror="this.src='https://via.placeholder.com/80x60'"/>
                <div style="flex:1">
                    <div class="title">${p.title || 'Product'}</div>
                    <div class="price">$${p.price ? p.price.toFixed(2) : '0.00'}</div>
                </div>
                <div class="qty-controls">
                    <button class="cart-minus">−</button>
                    <input class="cart-input" type="number" min="1" value="${item.qty}" style="width:60px;text-align:center" />
                    <button class="cart-plus">+</button>
                </div>
                <div style="width:80px; text-align:right">$${(p.price ? (p.price * item.qty).toFixed(2) : '0.00')}</div>
                <button class="remove-item" style="margin-left:10px">Remove</button>
            </div>
        `;
    }).join('');
    cartContent.innerHTML = `<div class="cart-list">${rows}</div><div class="cart-actions"><div>Total: $${cart.reduce((s,i)=>{
        const p = products.find(pp=>pp.id===i.id);
        return s + (p ? p.price * i.qty : 0);
    },0).toFixed(2)}</div><div><button id="clearCart">Clear Cart</button></div></div>`;
}

function showCartPage() {
    currentView = 'cart';
    if (homePage) homePage.style.display = 'none';
    if (detailPage) detailPage.style.display = 'none';
    if (cartPage) cartPage.style.display = 'block';
    if (homeBtn) homeBtn.style.display = 'inline-block';
}

document.addEventListener('click', (e) => {
    const target = e.target;
    
    // Handle clear cart button first (before early return)
    if (target.id === 'clearCart') {
        clearCart();
        loadCart();
        updateCartCount();
        renderCartPage();
        return;
    }
    
    const cartItemEl = target.closest('.cart-item');
    if (!cartItemEl) return;
    const id = Number(cartItemEl.dataset.id);
    const input = cartItemEl.querySelector('.cart-input');
    if (target.classList.contains('cart-plus')) {
        const val = parseInt(input.value) || 1;
        input.value = val + 1;
        updateCartItem(id, parseInt(input.value));
        renderCartPage();
    } else if (target.classList.contains('cart-minus')) {
        const val = parseInt(input.value) || 1;
        const next = Math.max(1, val - 1);
        input.value = next;
        updateCartItem(id, next);
        renderCartPage();
    } else if (target.classList.contains('remove-item')) {
        updateCartItem(id, 0);
        renderCartPage();
    }
});
document.addEventListener('input', (e) => {
    const target = e.target;
    if (target.classList && target.classList.contains('cart-input')) {
        const parent = target.closest('.cart-item');
        const id = Number(parent.dataset.id);
        let val = parseInt(target.value);
        if (isNaN(val) || val < 1) val = 1;
        target.value = val;
        updateCartItem(id, val);
        renderCartPage();
    }
});

