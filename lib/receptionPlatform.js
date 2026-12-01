export function notify(message) {
  window.alert(message);
}

export function confirmAction(message) {
  return window.confirm(message);
}

export function copyText(text) {
  return navigator.clipboard.writeText(text);
}

export function openWhatsApp(phone, text) {
  const query = `phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(text)}`;
  window.open(`https://api.whatsapp.com/send?${query}`, '_blank');
}
