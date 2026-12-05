// The links also lead to the individual cars when scripting is disabled.
const models = [
  { name: 'BMW M4 Competition', image: 'garage-m4.jpg' },
  { name: 'Tata Altroz–inspired hatchback', image: 'garage-hatch.jpg' },
  { name: 'Mahindra Thar–inspired 4×4', image: 'garage-utility.jpg' },
  { name: 'Ferrari 458 Italia', image: 'garage-458.jpg' }
];
const roster = document.querySelector('.roster');
const preview = document.getElementById('car-image');
const caption = document.getElementById('model-name');
const drive = document.getElementById('drive-car');
for (const link of roster.querySelectorAll('[data-car]')) {
  const button = document.createElement('button');
  const car = models[Number(link.dataset.car)];
  button.type = 'button';
  button.className = link.className;
  button.setAttribute('aria-pressed', link.classList.contains('selected'));
  button.append(...link.childNodes);
  link.replaceWith(button);
  button.addEventListener('click', () => {
    for (const option of roster.children) {
      option.classList.toggle('selected', option === button);
      option.setAttribute('aria-pressed', option === button);
    }
    preview.src = car.image;
    preview.alt = car.name + ' in the game showroom';
    caption.textContent = car.name;
    drive.href = link.href;
  });
}

const bar = document.querySelector('header');
const links = [...bar.querySelectorAll('nav a')];
const sections = links.map(link => document.querySelector(link.hash));
function updateNavigation() {
  const offset = bar.offsetHeight + 16;
  let active = links[0];
  sections.forEach((section, i) => {
    if (section.getBoundingClientRect().top <= offset) active = links[i];
  });
  if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
    active = links[links.length - 1];
  }
  for (const link of links) {
    if (link === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
addEventListener('scroll', updateNavigation, {passive: true});
addEventListener('resize', updateNavigation);
updateNavigation();
