const openTip = document.querySelector("#openTip");
const dialog = document.querySelector("#tipDialog");
const amountButtons = [...document.querySelectorAll("[data-amount]")];
const customAmount = document.querySelector("#customAmount");
const payButton = document.querySelector("#payButton");
const statusText = document.querySelector("#status");

let selectedAmount = null;

function setSelectedAmount(amount) {
  selectedAmount = amount;
  amountButtons.forEach((button) => {
    button.classList.toggle("selected", Number(button.dataset.amount) === amount);
  });
}

function customAmountInCents() {
  const value = Number.parseFloat(customAmount.value.replace(",", "."));
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}

openTip.addEventListener("click", () => {
  statusText.textContent = "";
  payButton.disabled = false;
  amountButtons.forEach((button) => {
    button.disabled = false;
  });
  dialog.showModal();
});

amountButtons.forEach((button) => {
  button.addEventListener("click", () => {
    customAmount.value = "";
    setSelectedAmount(Number(button.dataset.amount));
    startCheckout(selectedAmount);
  });
});

customAmount.addEventListener("input", () => {
  selectedAmount = null;
  amountButtons.forEach((button) => button.classList.remove("selected"));
});

async function startCheckout(amountCents) {
  if (!amountCents) {
    statusText.textContent = "choose an amount";
    return;
  }

  payButton.disabled = true;
  amountButtons.forEach((button) => {
    button.disabled = true;
  });
  statusText.textContent = "opening stripe...";

  try {
    const response = await fetch("/create-checkout-session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ amountCents })
    });
    const data = await response.json();

    if (!response.ok) throw new Error(data.error || "Could not start payment.");
    window.location.href = data.url;
  } catch (error) {
    statusText.textContent = error.message;
    payButton.disabled = false;
    amountButtons.forEach((button) => {
      button.disabled = false;
    });
  }
}

payButton.addEventListener("click", async () => {
  const amountCents = customAmount.value ? customAmountInCents() : selectedAmount;
  startCheckout(amountCents);
});
