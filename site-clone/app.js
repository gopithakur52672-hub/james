(function () {
  'use strict';

  const STORAGE_KEYS = {
    cart: 'clone_cart',
    address: 'clone_address'
  };

  function getJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function setJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function formatCurrencyINR(paiseOrRupees) {
    const value = Number(paiseOrRupees);
    if (!Number.isFinite(value)) return '₹0';
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
  }

  function ensureCartOrRedirect() {
    const cart = getJson(STORAGE_KEYS.cart, null);
    if (!cart) {
      location.href = './index.html';
      return null;
    }
    return cart;
  }

  function renderSummary(container, cart, address) {
    if (!container) return;
    const itemsTotal = cart.price * cart.quantity;
    const shipping = itemsTotal >= 1999 ? 0 : 79;
    const total = itemsTotal + shipping;

    container.innerHTML = '' +
      `<div class="summary-row"><span>Item</span><span>${cart.name} × ${cart.quantity}</span></div>` +
      `<div class="summary-row"><span>Variant</span><span>${cart.variant}</span></div>` +
      (address ? `<div class="summary-row"><span>Ship to</span><span>${escapeHtml(address.city)}, ${escapeHtml(address.state)}</span></div>` : '') +
      `<div class="summary-row"><span>Subtotal</span><span>${formatCurrencyINR(itemsTotal)}</span></div>` +
      `<div class="summary-row"><span>Shipping</span><span>${shipping ? formatCurrencyINR(shipping) : 'Free'}</span></div>` +
      `<div class="summary-total"><span>Total</span><span>${formatCurrencyINR(total)}</span></div>`;
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[s]));
  }

  function onReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function productPageInit() {
    const titleEl = document.getElementById('product-title');
    const priceEl = document.getElementById('product-price');
    const variantEl = document.getElementById('variant');
    const qtyInput = document.getElementById('quantity');
    const addBtn = document.getElementById('addToAddress');

    if (!titleEl || !priceEl || !variantEl || !qtyInput || !addBtn) return;

    // Quantity controls
    document.querySelectorAll('.qty-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-action');
        const current = parseInt(qtyInput.value || '1', 10);
        const next = Math.max(1, current + (action === 'inc' ? 1 : -1));
        qtyInput.value = String(next);
      });
    });

    addBtn.addEventListener('click', () => {
      const quantity = Math.max(1, parseInt(qtyInput.value || '1', 10));
      const price = parseInt(priceEl.dataset.price || '0', 10);
      const cart = {
        productId: 'prod_001',
        name: titleEl.textContent.trim(),
        variant: variantEl.value,
        price,
        quantity
      };
      setJson(STORAGE_KEYS.cart, cart);
      location.href = './address.html';
    });

    // If user had a cart, prefill qty/variant
    const existing = getJson(STORAGE_KEYS.cart, null);
    if (existing) {
      variantEl.value = existing.variant || 'default';
      qtyInput.value = String(existing.quantity || 1);
    }
  }

  function addressPageInit() {
    const cart = ensureCartOrRedirect();
    if (!cart) return;

    const form = document.getElementById('addressForm');
    const summary = document.getElementById('summary');

    renderSummary(summary, cart, null);

    // Prefill if exists
    const existing = getJson(STORAGE_KEYS.address, {});
    if (form && existing) {
      Array.from(form.elements).forEach(el => {
        if (el.name && Object.prototype.hasOwnProperty.call(existing, el.name)) {
          el.value = existing[el.name] || '';
        }
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = formToObject(form);
      const errors = validateAddress(data);
      clearErrors(form);
      if (Object.keys(errors).length) {
        showErrors(form, errors);
        return;
      }
      setJson(STORAGE_KEYS.address, data);
      location.href = './payment.html';
    });
  }

  function paymentPageInit() {
    const cart = ensureCartOrRedirect();
    if (!cart) return;
    const address = getJson(STORAGE_KEYS.address, null);
    if (!address) { location.href = './address.html'; return; }

    const form = document.getElementById('paymentForm');
    const summary = document.getElementById('summary');
    renderSummary(summary, cart, address);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = formToObject(form);
      const errors = validatePayment(data);
      clearErrors(form);
      if (Object.keys(errors).length) {
        showErrors(form, errors);
        return;
      }

      const overlay = document.getElementById('overlay');
      const overlayText = document.getElementById('overlay-text');
      overlay.classList.remove('hidden');
      overlayText.textContent = 'Processing payment…';

      setTimeout(() => {
        overlayText.textContent = 'Payment successful! 🎉';
        // Clear state after success
        localStorage.removeItem(STORAGE_KEYS.cart);
        localStorage.removeItem(STORAGE_KEYS.address);
        setTimeout(() => {
          location.href = './index.html';
        }, 1200);
      }, 1200);
    });
  }

  function formToObject(form) {
    const obj = {};
    new FormData(form).forEach((v, k) => { obj[k] = String(v).trim(); });
    return obj;
  }

  function clearErrors(form) {
    form.querySelectorAll('.err').forEach(el => el.textContent = '');
  }

  function showErrors(form, errors) {
    Object.entries(errors).forEach(([name, message]) => {
      const errEl = form.querySelector(`.err[data-for="${name}"]`);
      if (errEl) errEl.textContent = message;
    });
  }

  function validateAddress(d) {
    const errors = {};
    if (!d.fullName) errors.fullName = 'Enter your full name';
    if (!/^[0-9]{10}$/.test(d.phone || '')) errors.phone = 'Enter a valid 10-digit phone';
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) errors.email = 'Enter a valid email';
    if (!d.line1) errors.line1 = 'Address is required';
    if (!d.city) errors.city = 'City is required';
    if (!d.state) errors.state = 'State is required';
    if (!/^[0-9]{6}$/.test(d.zip || '')) errors.zip = 'Enter a 6-digit PIN';
    if (!d.country) errors.country = 'Country is required';
    return errors;
  }

  function validatePayment(d) {
    const errors = {};
    if (!d.cardName) errors.cardName = 'Name on card is required';

    const num = (d.cardNumber || '').replace(/\s+/g, '');
    if (!/^[0-9]{12,19}$/.test(num) || !luhnCheck(num)) errors.cardNumber = 'Enter a valid card number';

    if (!/^(0[1-9]|1[0-2])\/[0-9]{2}$/.test(d.expiry || '')) errors.expiry = 'Use MM/YY format';

    if (!/^[0-9]{3,4}$/.test(d.cvv || '')) errors.cvv = 'Enter 3-4 digit CVV';

    return errors;
  }

  function luhnCheck(numberString) {
    let sum = 0; let shouldDouble = false;
    for (let i = numberString.length - 1; i >= 0; i--) {
      let digit = numberString.charCodeAt(i) - 48;
      if (shouldDouble) {
        digit *= 2; if (digit > 9) digit -= 9;
      }
      sum += digit;
      shouldDouble = !shouldDouble;
    }
    return sum % 10 === 0;
  }

  onReady(() => {
    const page = (document.body.dataset.page || '').toLowerCase();
    if (page === 'product') productPageInit();
    if (page === 'address') addressPageInit();
    if (page === 'payment') paymentPageInit();
  });
})();
