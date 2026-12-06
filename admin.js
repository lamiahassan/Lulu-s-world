
const loginPanel = document.getElementById('loginPanel');
const dashboard = document.getElementById('dashboard');
const loginForm = document.getElementById('loginForm');
const loginMessage = document.getElementById('loginMessage');
const dashboardMessage = document.getElementById('dashboardMessage');
const ordersContainer = document.getElementById('orders');

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || 'Something went wrong');
  }

  return result;
}

function showDashboard() {
  loginPanel.classList.add('hidden');
  dashboard.classList.remove('hidden');
  loadOrders();
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const button = document.getElementById('loginButton');
  button.disabled = true;
  loginMessage.textContent = 'Checking...';

  try {
    await api('/api/admin-login', {
      method: 'POST',
      body: JSON.stringify({
        password: document.getElementById('password').value
      })
    });

    loginMessage.textContent = '';
    showDashboard();

  } catch (error) {
    loginMessage.textContent = error.message;

  } finally {
    button.disabled = false;
  }
});

function addText(parent, tag, value) {
  const element = document.createElement(tag);
  element.textContent = value || '-';
  parent.appendChild(element);
  return element;
}

function createOrderCard(order) {
  const card = document.createElement('article');
  card.className = 'order';

  addText(card, 'h3', `Order ${order.order_number || order.id}`);
  addText(card, 'p', `Customer: ${order.customer_name}`);
  addText(card, 'p', `Email: ${order.email}`);
  addText(card, 'p', `Phone: ${order.phone}`);
  addText(card, 'p', `Address: ${order.address}`);
  addText(card, 'p', 'Book: EGP 300');
  addText(card, 'p', 'Shipping: EGP 85');
  addText(card, 'p', 'Total: EGP 385');

  const payment = document.createElement('span');
  payment.className = 'status';

  const isPaid = String(order.payment_status || '').toLowerCase() === 'paid';
  payment.classList.toggle('paid', isPaid);
  payment.textContent = isPaid ? 'Paid' : 'Pending payment';

  card.appendChild(payment);

  if (order.photo_url) {
    const image = document.createElement('img');
    image.className = 'photo';
    image.src = order.photo_url;
    image.alt = 'Customer uploaded photo';
    image.loading = 'lazy';
    card.appendChild(image);
  } else {
    addText(card, 'p', 'Original photo is not available.');
  }

  if (order.book_url) {
    const link = document.createElement('a');
    link.href = order.book_url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Open finished coloring book PDF';
    card.appendChild(link);
  } else {
    addText(card, 'p', 'Coloring book has not been generated yet.');
  }

  const actions = document.createElement('div');
  actions.className = 'actions';

  if (isPaid && !order.book_url) {
    const generateButton = document.createElement('button');
    generateButton.textContent = 'Generate PDF';

    generateButton.addEventListener('click', async () => {
      if (!confirm('Generate a PDF preview for this order?')) return;

      generateButton.disabled = true;
      generateButton.textContent = 'Generating...';

      try {
        await api('/api/generate-pdf', {
          method: 'POST',
          body: JSON.stringify({
            orderId: order.id
          })
        });

        await loadOrders();

      } catch (error) {
        alert(error.message);
        generateButton.disabled = false;
        generateButton.textContent = 'Generate PDF';
      }
    });

    actions.appendChild(generateButton);
  }

  if (!isPaid) {
    const button = document.createElement('button');
    button.textContent = 'Confirm Payment';

    button.addEventListener('click', async () => {
      if (!confirm('Confirm that payment has been received?')) return;

      button.disabled = true;

      try {
        await api('/api/admin-update-order', {
          method: 'POST',
          body: JSON.stringify({
            orderId: order.id,
            action: 'confirm-payment'
          })
        });

        await loadOrders();

      } catch (error) {
        alert(error.message);
        button.disabled = false;
      }
    });

    actions.appendChild(button);
  }

  card.appendChild(actions);
  return card;
}

async function loadOrders() {
  dashboardMessage.textContent = 'Loading orders...';
  ordersContainer.replaceChildren();

  try {
    const result = await api('/api/admin-orders');

    if (!result.orders.length) {
      dashboardMessage.textContent = 'No orders yet.';
      return;
    }

    result.orders.forEach(order => {
      ordersContainer.appendChild(createOrderCard(order));
    });

    dashboardMessage.textContent =
      `${result.orders.length} order(s)`;

  } catch (error) {
    dashboardMessage.textContent = error.message;
  }
}

document.getElementById('refreshButton')
  .addEventListener('click', loadOrders);
