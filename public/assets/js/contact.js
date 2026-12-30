(() => {
  const form = document.querySelector('#feedbackForm');
  const message = form.elements.message;
  const email = 'hello@cfi.ccwu.cc';
  message.addEventListener('input', () => {
    document.querySelector('#cfCount').textContent = message.value.length + ' / 2000';
    message.setCustomValidity(message.value.trim().length < 5 ? '请至少填写五个字' : '');
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const subject = form.querySelector('input:checked + span').textContent;
    const { name, email: reply } = form.elements;
    const body = [message.value.trim(), name.value, reply.value].filter(Boolean).join('\n\n');
    location.href = 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  });
  document.querySelectorAll('[data-copy-email]').forEach(button => {
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(email);
        const label = button.querySelector('.cf-copy-label') || button;
        const initial = label.textContent;
        label.textContent = '已复制邮箱';
        setTimeout(() => { label.textContent = initial; }, 1600);
      } catch {
        window.prompt('复制邮箱', email);
      }
    });
  });
})();
