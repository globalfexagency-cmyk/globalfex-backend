// Configuration
const BACKEND_URL = window.BACKEND_URL || 'http://localhost:3000';

// Mobile menu toggle
const menuBtn = document.getElementById('menu-btn');
const navMenu = document.querySelector('.nav-menu');

if (menuBtn && navMenu) {
    menuBtn.addEventListener('click', () => {
        navMenu.classList.toggle('active');
        menuBtn.setAttribute('aria-expanded', 
            menuBtn.getAttribute('aria-expanded') === 'false' ? 'true' : 'false'
        );
    });

    // Close menu when a link is clicked
    navMenu.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
            navMenu.classList.remove('active');
            menuBtn.setAttribute('aria-expanded', 'false');
        });
    });
}

// Smooth scroll for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        const href = this.getAttribute('href');
        if (href !== '#' && document.querySelector(href)) {
            e.preventDefault();
            const target = document.querySelector(href);
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// Update active nav link based on scroll position
window.addEventListener('scroll', () => {
    let current = '';
    const sections = document.querySelectorAll('header, section');
    
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        const sectionHeight = section.clientHeight;
        if (scrollY >= sectionTop - 200) {
            current = section.getAttribute('id');
        }
    });

    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href').slice(1) === current) {
            link.classList.add('active');
        }
    });

    const whatsappButton = document.querySelector('.whatsapp-float');
    if (whatsappButton) {
        const offset = Math.min(window.scrollY * 0.04, 40);
        whatsappButton.style.setProperty('--whatsapp-offset', `${offset}px`);
    }
});

const testimonialGrid = document.querySelector('.testimonials-grid');
const showMoreBtn = document.getElementById('show-more-testimonials');
if (testimonialGrid && showMoreBtn) {
    showMoreBtn.addEventListener('click', () => {
        const isCollapsed = testimonialGrid.classList.contains('collapsed');
        if (isCollapsed) {
            testimonialGrid.classList.remove('collapsed');
            showMoreBtn.textContent = 'Show Less Reviews';
        } else {
            testimonialGrid.classList.add('collapsed');
            showMoreBtn.textContent = 'See More Reviews';
            testimonialGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
}

// Modal functionality
const applyBtn = document.getElementById('apply-btn');
const passportBtn = document.getElementById('passport-btn');
const applyModal = document.getElementById('apply-modal');
const passportModal = document.getElementById('passport-modal');
const paymentModal = document.getElementById('payment-modal');
const successModal = document.getElementById('success-modal');
const closeModal = document.getElementById('close-modal');
const closePassport = document.getElementById('close-passport');
const closePayment = document.getElementById('close-payment');
const closeSuccess = document.getElementById('close-success');
const submitBtn = document.getElementById('submit-btn');
const passportSubmitBtn = document.getElementById('passport-submit-btn');
const payBtn = document.getElementById('pay-btn');
const okBtn = document.getElementById('ok-btn');
const paymentDescription = document.getElementById('payment-description');
const successMessage = document.getElementById('success-message');
const applyForm = document.getElementById('apply-form');
const passportForm = document.getElementById('passport-form');

let currentPaymentOrder = null;
let currentPaymentReference = null;
let paymentStatusInterval = null;

function openModal(modal) {
    if (!modal) return;
    modal.style.display = 'block';
}

function closeModalElement(modal) {
    if (!modal) return;
    modal.style.display = 'none';
}

function openPaymentModal(paymentType, amount, description, email, phone) {
    currentPaymentOrder = { paymentType, amount, email, phone, description, currency: 'KES' };
    currentPaymentReference = null;
    if (paymentDescription) {
        paymentDescription.textContent = `${description}: ${amount} KSH`;
    }
    openModal(paymentModal);
}

function openStatusMessage(message) {
    if (paymentDescription) {
        paymentDescription.textContent = message;
    }
}

function openSuccessModal(message) {
    if (successMessage) {
        successMessage.textContent = message;
    }
    openModal(successModal);
}

function stopPaymentPolling() {
    if (paymentStatusInterval) {
        clearInterval(paymentStatusInterval);
        paymentStatusInterval = null;
    }
}

async function readResponseText(response) {
    try {
        return await response.clone().text();
    } catch (error) {
        if (response.bodyUsed) {
            console.warn('Response body already read; using fallback.', error);
            return '';
        }
        throw error;
    }
}

async function checkPaymentStatus() {
    if (!currentPaymentReference) return;

    try {
        const response = await fetch(`${BACKEND_URL}/api/order-status?reference=${encodeURIComponent(currentPaymentReference)}`);
        const text = await readResponseText(response);
        let result;
        try {
            result = text ? JSON.parse(text) : null;
        } catch (parseError) {
            console.warn('Status check invalid JSON response:', text);
            return;
        }

        if (!response.ok || !result || !result.success) {
            console.warn('Status check failed', result);
            return;
        }

        if (result.status === 'COMPLETED' || result.status === 'PAID' || result.status === 'SUCCESS') {
            stopPaymentPolling();
            closeModalElement(paymentModal);
            openSuccessModal('Payment confirmed successfully. Your transaction has been completed.');
            currentPaymentReference = null;
            currentPaymentOrder = null;
        } else {
            openStatusMessage(`Payment pending. Waiting for confirmation... (${result.status})`);
        }
    } catch (error) {
        console.error('Status check error:', error);
    }
}

async function submitPayment() {
    if (!currentPaymentOrder) return;

    payBtn.disabled = true;
    payBtn.textContent = 'Processing...';

    try {
        const response = await fetch(`${BACKEND_URL}/api/stkpush`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(currentPaymentOrder)
        });

        const text = await readResponseText(response);
        let result;
        try {
            result = text ? JSON.parse(text) : null;
        } catch (parseError) {
            throw new Error(`Invalid JSON response from server: ${text || response.statusText}`);
        }

        if (!response.ok || !result || !result.success) {
            const errorPayload = result ? JSON.stringify(result) : 'no response body';
            throw new Error(`STK push request failed (status ${response.status}): ${errorPayload}`);
        }

        currentPaymentReference = result.reference || null;
        openStatusMessage(`STK push sent. Please confirm the payment on your phone.`);

        if (currentPaymentReference) {
            stopPaymentPolling();
            paymentStatusInterval = setInterval(checkPaymentStatus, 10000);
            await checkPaymentStatus();
        }
    } catch (error) {
        console.error('STK push failed:', error);
        const safeMessage = typeof error === 'string' ? error : error?.message || 'Unable to send payment request. Please try again.';
        alert(`STK push failed: ${safeMessage}`);
    } finally {
        payBtn.disabled = false;
        payBtn.textContent = 'Pay Now';
    }
}

function getFieldValue(id) {
    const field = document.getElementById(id);
    return field ? field.value.trim() : '';
}

function isValidPhone(phone) {
    const cleaned = phone.replace(/\s+/g, '');
    return /^\+?\d{8,15}$/.test(cleaned);
}

async function createStkPush(phone, amount, description, customerName, email) {
    if (!isValidPhone(phone)) {
        alert('Please enter a valid phone number, including country code if possible.');
        return;
    }

    currentPaymentOrder = {
        phone,
        amount,
        description,
        customerName,
        email,
        paymentType: description
    };

    openPaymentModal(description, amount, description, email, phone);
    openStatusMessage(`Requesting payment of ${amount} KSH to ${phone}...`);
    await submitPayment();
}

// Open apply modal
if (applyBtn) {
    applyBtn.addEventListener('click', () => {
        openModal(applyModal);
    });
}

if (submitBtn) {
    submitBtn.addEventListener('click', async () => {
        if (!handleFormValidation(applyForm, ['name', 'email', 'country', 'phone', 'desired-job'])) {
            alert('Please fill in all required application fields.');
            return;
        }

        const phone = getFieldValue('phone');
        const fullName = getFieldValue('name');
        const email = getFieldValue('email');
        await createStkPush(phone, 2000, 'Job Application Fee', fullName, email);
    });
}

if (passportBtn) {
    passportBtn.addEventListener('click', () => {
        openModal(passportModal);
    });
}

if (passportSubmitBtn) {
    passportSubmitBtn.addEventListener('click', async () => {
        if (!handleFormValidation(passportForm, ['passport-name', 'passport-email', 'passport-country', 'passport-phone', 'national-id', 'passport-photo'])) {
            alert('Please fill in all required passport application fields.');
            return;
        }

        const phone = getFieldValue('passport-phone');
        const fullName = getFieldValue('passport-name');
        const email = getFieldValue('passport-email');
        await createStkPush(phone, 12500, 'Passport Application Fee', fullName, email);
    });
}

// Contact agent buttons for additional services
const contactServiceButtons = document.querySelectorAll('.service-btn.contact-service');
contactServiceButtons.forEach((button) => {
    button.addEventListener('click', () => {
        const serviceName = button.dataset.service || 'this service';
        const message = `To request ${serviceName}, please contact our agent on WhatsApp +254140009030.`;
        if (confirm(`${message}\n\nOpen WhatsApp now?`)) {
            window.open('https://wa.me/254140009030', '_blank');
        }
    });
});

// Close modals
if (closeModal) closeModal.addEventListener('click', () => closeModalElement(applyModal));
if (closePassport) closePassport.addEventListener('click', () => closeModalElement(passportModal));
if (closePayment) closePayment.addEventListener('click', () => {
    closeModalElement(paymentModal);
    stopPaymentPolling();
});
if (closeSuccess) closeSuccess.addEventListener('click', () => closeModalElement(successModal));
if (okBtn) okBtn.addEventListener('click', () => closeModalElement(successModal));

// Close modal when clicking outside
window.addEventListener('click', (e) => {
    if (e.target === applyModal) closeModalElement(applyModal);
    if (e.target === passportModal) closeModalElement(passportModal);
    if (e.target === paymentModal) {
        closeModalElement(paymentModal);
        stopPaymentPolling();
    }
    if (e.target === successModal) closeModalElement(successModal);
});

function handleFormValidation(form, fields) {
    return fields.every((fieldId) => {
        const field = document.getElementById(fieldId);
        return field && field.value.trim() !== '';
    });
}

if (payBtn) {
    payBtn.addEventListener('click', submitPayment);
}
