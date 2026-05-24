const express = require('express');
const path = require('path');
const axios = require('axios');
const { sendNotification } = require('./sendEmail');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname, '.')));

// In-memory store for pending payments (reference -> details)
const pendingPayments = {};
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Backend is running' });
});

app.post('/api/stkpush', async (req, res) => {
  try {
    const { phone, amount, description, customerName, email } = req.body;
    if (!phone || !amount) {
      return res.status(400).json({ success: false, message: 'Phone number and amount are required.' });
    }

    const normalizedPhone = phone.replace(/\s+/g, '');
    const externalReference = `GFEX-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const config = {
      method: 'POST',
      url: 'https://backend.payhero.co.ke/api/v2/payments',
      headers: {
        'Authorization': process.env.PAYHERO_AUTH || 'Basic S1ZicExJQ2hKYndPejc2UGltY2k6U0dUY0xta0xiQWQ2Wm1CMVpQWm9MMElNc2oxZ1FyOWFSVlVRcEFCVw==',
        'Content-Type': 'application/json',
      },
      data: {
        amount,
        phone_number: normalizedPhone,
        channel_id: 8494,
        provider: 'm-pesa',
        external_reference: externalReference,
        customer_name: customerName || 'Guest',
        callback_url: `${BASE_URL}/api/payhero/callback`,
        metadata: {
          description: description || 'Payment request',
          email: email || ''
        }
      }
    };

    // Store pending payment so a webhook callback can confirm and trigger the email
    pendingPayments[externalReference] = {
      phone: normalizedPhone,
      amount,
      description,
      customerName,
      email,
      reference: externalReference,
      status: 'PENDING',
      createdAt: Date.now(),
      emailed: false
    };

    // Respond immediately with a reference so frontend can track the payment
    res.json({ success: true, message: 'STK push initiated', reference: externalReference });

    // Fire-and-forget the upstream request (we'll wait for webhook confirmation for final status)
    axios(config)
      .then((response) => {
        pendingPayments[externalReference].upstream = response.data;
        pendingPayments[externalReference].upstreamStatus = 'REQUESTED';
      })
      .catch((error) => {
        pendingPayments[externalReference].upstreamError = error.response?.data || error.message || String(error);
        pendingPayments[externalReference].upstreamStatus = 'ERROR';
        console.error('STK push upstream error for', externalReference, pendingPayments[externalReference].upstreamError);
      });
  } catch (error) {
    console.error('stkpush error:', error);
    res.status(500).json({ success: false, message: 'Internal server error', error: String(error) });
  }
});

// Get payment status
app.get('/api/order-status', (req, res) => {
  try {
    const reference = req.query.reference;
    if (!reference) {
      return res.status(400).json({ success: false, message: 'Missing reference query parameter.' });
    }

    const payment = pendingPayments[reference];
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Reference not found', status: 'UNKNOWN' });
    }

    return res.json({
      success: true,
      reference,
      status: payment.status || 'PENDING',
      upstream: payment.upstream || null
    });
  } catch (error) {
    console.error('order-status error:', error);
    res.status(500).json({ success: false, message: 'Internal server error', error: String(error) });
  }
});

// PayHero webhook callback endpoint
app.post('/api/payhero/callback', async (req, res) => {
  try {
    const { reference, status } = req.body || {};
    
    // Acknowledge receipt immediately (PayHero requires fast response)
    res.json({ success: true, message: 'Callback received' });

    if (!reference || !status) {
      console.warn('Invalid callback payload:', req.body);
      return;
    }

    // Update payment status
    const pending = pendingPayments[reference];
    if (!pending) {
      console.warn('Callback for unknown reference:', reference);
      return;
    }

    pending.status = status.toUpperCase();
    pending.callbackReceivedAt = Date.now();

    // Send email on successful payment
    if (['COMPLETED', 'PAID', 'SUCCESS'].includes(pending.status) && pending.email && !pending.emailed) {
      try {
        let subject = 'Payment received — Next steps with Global Fex Agency';
        let text = '';
        let html = '';
        if ((pending.description || '').toLowerCase().includes('passport') || Number(pending.amount) === 12500) {
          subject = 'Passport payment successful — Contact our agent';
          text = `Hello ${pending.customerName || 'Applicant'},\n\nWe have received your passport application payment of KSH ${pending.amount}. Your payment reference is ${reference}. Please contact our agent if you need further assistance. If you do not hear from us within 24 hours, please reach out to our support on WhatsApp +254140009030.`;
          html = `<p>Hello ${pending.customerName || 'Applicant'},</p><p>We have received your passport application payment of <strong>KSH ${pending.amount}</strong>. Your payment reference is <strong>${reference}</strong>.</p><p>Please contact our agent if you need further assistance. If you do not hear from us within 24 hours, please reach out to our support on WhatsApp <a href="https://wa.me/254140009030">+254140009030</a>.</p>`;
        } else {
          subject = 'Registration fee received — Proceed to next step';
          text = `Hello ${pending.customerName || 'Applicant'},\n\nThank you for your payment of KSH ${pending.amount} for the registration/application fee. You qualify for the next step of the application. Please return to the website to apply for a passport if you do not already have one, or contact our agent if you need help. If you do not hear from us within 24 hours, please reach out to our support on WhatsApp +254140009030.`;
          html = `<p>Hello ${pending.customerName || 'Applicant'},</p><p>Thank you for your payment of <strong>KSH ${pending.amount}</strong> for the registration/application fee. You qualify for the next step of the application.</p><p>Please <a href="/">return to the website</a> to apply for a passport if you do not already have one, or contact our agent for assistance. If you do not hear from us within 24 hours, please reach out to our support on WhatsApp <a href="https://wa.me/254140009030">+254140009030</a>.</p>`;
        }
        await sendNotification(pending.email, subject, text, html);
        pending.emailed = true;
        pending.emailedAt = Date.now();
      } catch (err) {
        console.error('Callback email send error:', err);
      }
    }
  } catch (error) {
    console.error('payhero/callback error:', error);
    res.status(500).json({ success: false, message: 'Internal server error', error: String(error) });
  }
});

// Local testing endpoint to simulate PayHero callback (useful when running locally)
app.post('/api/mock-confirm', async (req, res) => {
  const { reference, status } = req.body || {};
  if (!reference || !status) return res.status(400).json({ success: false, message: 'reference and status required' });

  // Fake a callback body
  const fakeBody = { reference, status };
  // Call the same handler logic by POSTing to our callback route internally
  try {
    // Reuse the webhook logic by directly invoking the handler code path
    // For simplicity, we just update the pendingPayments and trigger email logic
    const pending = pendingPayments[reference];
    if (!pending) return res.status(404).json({ success: false, message: 'reference not found' });
    pending.status = status.toUpperCase();
    // If status indicates success, run the same email path
    if (['COMPLETED', 'PAID', 'SUCCESS'].includes(pending.status) && pending.email && !pending.emailed) {
      try {
        let subject = 'Payment received — Next steps with Global Fex Agency';
        let text = '';
        let html = '';
        if ((pending.description || '').toLowerCase().includes('passport') || Number(pending.amount) === 12500) {
          subject = 'Passport payment successful — Contact our agent';
          text = `Hello ${pending.customerName || 'Applicant'},\n\nWe have received your passport application payment of KSH ${pending.amount}. Your payment reference is ${reference}. Please contact our agent if you need further assistance. If you do not hear from us within 24 hours, please reach out to our support on WhatsApp +254140009030.`;
          html = `<p>Hello ${pending.customerName || 'Applicant'},</p><p>We have received your passport application payment of <strong>KSH ${pending.amount}</strong>. Your payment reference is <strong>${reference}</strong>.</p><p>Please contact our agent if you need further assistance. If you do not hear from us within 24 hours, please reach out to our support on WhatsApp <a href=\"https://wa.me/254140009030\">+254140009030</a>.</p>`;
        } else {
          subject = 'Registration fee received — Proceed to next step';
          text = `Hello ${pending.customerName || 'Applicant'},\n\nThank you for your payment of KSH ${pending.amount} for the registration/application fee. You qualify for the next step of the application. Please return to the website to apply for a passport if you do not already have one, or contact our agent if you need help. If you do not hear from us within 24 hours, please reach out to our support on WhatsApp +254140009030.`;
          html = `<p>Hello ${pending.customerName || 'Applicant'},</p><p>Thank you for your payment of <strong>KSH ${pending.amount}</strong> for the registration/application fee. You qualify for the next step of the application.</p><p>Please <a href=\"/\">return to the website</a> to apply for a passport if you do not already have one, or contact our agent for assistance. If you do not hear from us within 24 hours, please reach out to our support on WhatsApp <a href=\"https://wa.me/254140009030\">+254140009030</a>.</p>`;
        }
        await sendNotification(pending.email, subject, text, html);
        pending.emailed = true;
        pending.emailedAt = Date.now();
      } catch (err) {
        console.error('mock-confirm email send error', err);
      }
    }
    return res.json({ success: true, message: 'Mock confirm handled' });
  } catch (err) {
    return res.status(500).json({ success: false, error: String(err) });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
