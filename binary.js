// Binary calculator: tap bits, or type a denary number
(function () {
  const box = document.getElementById('binary-calc');
  if (!box) return;
  box.innerHTML = '<h3>Binary Calculator</h3><p>Tap the bits, or type a number from 0 to 255.</p><div class="bit-row"></div>' +
    '<label>Denary <input type="number" min="0" max="255" step="1"></label><p class="bit-out" aria-live="polite"></p>';
  const row = box.querySelector('.bit-row'), input = box.querySelector('input'), out = box.querySelector('.bit-out');
  let value = 65;
  const bits = [128, 64, 32, 16, 8, 4, 2, 1].map(place => {
    const b = document.createElement('button');
    b.type = 'button';
    b.onclick = () => { value ^= place; show(true); };
    row.appendChild(b);
    return { b, place };
  });
  function show(updateInput) {
    bits.forEach(({ b, place }) => {
      const on = (value & place) !== 0;
      b.innerHTML = `<strong>${on ? 1 : 0}</strong><small>${place}</small>`;
      b.setAttribute('aria-pressed', on);
    });
    if (updateInput) input.value = value;
    out.textContent = `Binary ${value.toString(2).padStart(8, '0')}  =  Denary ${value}  =  Hexadecimal ${value.toString(16).toUpperCase().padStart(2, '0')}`;
  }
  input.oninput = () => {
    const n = Number(input.value);
    if (input.value !== '' && Number.isInteger(n) && n >= 0 && n <= 255) { value = n; show(false); }
    else out.textContent = 'Type a whole number from 0 to 255';
  };
  show(true);
})();
