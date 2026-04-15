let paskutinisKodas = '';
let skenerisAktyvus = false;
let html5QrCode;
let pasirinkta = '';
let pasirinktasEmail = '';

// ==================== LAIKAS IŠ TELEFONO ====================

function gautiLaika() {
  const now = new Date();
  const data = now.toLocaleDateString('lt-LT');
  const laikas = now.toLocaleTimeString('lt-LT');
  return { data, laikas };
}

// ==================== CUSTOM DROPDOWN (VIETOS) ====================

function toggleDropdown() {
  const dd = document.getElementById('selectDropdown');
  dd.style.display = dd.style.display === 'none' ? 'block' : 'none';
}

document.addEventListener('click', function(e) {
  const vietaWrapper = document.querySelector('.custom-select-wrapper');
  if (vietaWrapper && !vietaWrapper.contains(e.target)) {
    document.getElementById('selectDropdown').style.display = 'none';
  }
  const emailWrapper = document.querySelector('.email-select-wrapper');
  if (emailWrapper && !emailWrapper.contains(e.target)) {
    document.getElementById('emailDropdown').style.display = 'none';
  }
});

function rodytiDropdown(vietos) {
  const dd = document.getElementById('selectDropdown');
  dd.innerHTML = vietos.map(v => `
    <div class="custom-select-item" style="display:flex; align-items:center; justify-content:space-between;">
      <span onclick="pasirinktiVieta('${v.pavadinimas}')" style="flex:1; padding:10px 12px; cursor:pointer;">${v.pavadinimas}</span>
      <button onclick="tryntiVieta(${v.id}, event)" style="background:none; border:none; font-size:1.1rem; cursor:pointer; padding:8px 12px;">🗑</button>
    </div>
  `).join('');
  if (vietos.length > 0 && !pasirinkta) {
    pasirinktiVieta(vietos[0].pavadinimas);
  }
}

function pasirinktiVieta(pavadinimas) {
  pasirinkta = pavadinimas;
  document.getElementById('selectText').innerText = pavadinimas;
  document.getElementById('selectDropdown').style.display = 'none';
}

async function krautiVietas() {
  const res = await fetch('/api/vietos');
  const vietos = await res.json();
  rodytiDropdown(vietos);
}

function rodytiNaujaVieta() {
  const div = document.getElementById('naujaVietaDiv');
  div.style.display = div.style.display === 'none' ? 'block' : 'none';
}

async function pridėtiVieta() {
  const pavadinimas = document.getElementById('naujaVieta').value.trim();
  if (!pavadinimas) return alert('Įveskite vietos pavadinimą!');
  const res = await fetch('/api/vietos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pavadinimas })
  });
  if (res.ok) {
    document.getElementById('naujaVieta').value = '';
    document.getElementById('naujaVietaDiv').style.display = 'none';
    await krautiVietas();
    pasirinktiVieta(pavadinimas);
    alert('✅ Vieta pridėta!');
  } else {
    alert('Tokia vieta jau egzistuoja!');
  }
}

async function tryntiVieta(id, event) {
  event.stopPropagation();
  if (!confirm('Ištrinti šią vietą?')) return;
  await fetch(`/api/vietos/${id}`, { method: 'DELETE' });
  pasirinkta = '';
  document.getElementById('selectText').innerText = 'Pasirinkite...';
  await krautiVietas();
}

// ==================== EMAIL DROPDOWN ====================

function toggleEmailDropdown() {
  const dd = document.getElementById('emailDropdown');
  dd.style.display = dd.style.display === 'none' ? 'block' : 'none';
}

function rodytiEmailDropdown(emails) {
  const dd = document.getElementById('emailDropdown');
  if (emails.length === 0) {
    dd.innerHTML = '<div style="padding:10px 12px; color:#888;">Nėra išsaugotų</div>';
    return;
  }
  dd.innerHTML = emails.map(e => `
    <div class="custom-select-item" style="display:flex; align-items:center; justify-content:space-between;">
      <span onclick="pasirinktiEmail('${e.adresas}')" style="flex:1; padding:10px 12px; cursor:pointer;">${e.adresas}</span>
      <button onclick="tryntiEmail(${e.id}, event)" style="background:none; border:none; font-size:1.1rem; cursor:pointer; padding:8px 12px;">🗑</button>
    </div>
  `).join('');
}

function pasirinktiEmail(adresas) {
  pasirinktasEmail = adresas;
  document.getElementById('emailText').innerText = adresas;
  document.getElementById('emailDropdown').style.display = 'none';
}

async function krautiEmails() {
  const res = await fetch('/api/emails');
  const emails = await res.json();
  rodytiEmailDropdown(emails);
}

function rodytiNaujaEmail() {
  const div = document.getElementById('naujoEmailDiv');
  div.style.display = div.style.display === 'none' ? 'block' : 'none';
}

async function pridėtiEmail() {
  const adresas = document.getElementById('naujoEmailInput').value.trim();
  if (!adresas) return alert('Įveskite el. pašto adresą!');
  const res = await fetch('/api/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adresas })
  });
  if (res.ok) {
    document.getElementById('naujoEmailInput').value = '';
    document.getElementById('naujoEmailDiv').style.display = 'none';
    await krautiEmails();
    pasirinktiEmail(adresas);
  } else {
    alert('Toks el. paštas jau egzistuoja!');
  }
}

async function tryntiEmail(id, event) {
  event.stopPropagation();
  if (!confirm('Ištrinti šį el. paštą?')) return;
  await fetch(`/api/emails/${id}`, { method: 'DELETE' });
  pasirinktasEmail = '';
  document.getElementById('emailText').innerText = 'Pasirinkite...';
  await krautiEmails();
}

// ==================== SKENERIS ====================

function toggleSkeneris() {
  if (skenerisAktyvus) {
    stabdytiSkeneris();
  } else {
    document.getElementById('skeneris').style.display = 'block';
    html5QrCode = new Html5Qrcode('reader');
    html5QrCode.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: 250 },
      (decodedText) => {
        paskutinisKodas = decodedText;
        document.getElementById('kodasText').innerText = decodedText;
        document.getElementById('rezultatas').style.display = 'block';
        stabdytiSkeneris();
      }
    );
    skenerisAktyvus = true;
  }
}

function stabdytiSkeneris() {
  if (html5QrCode) {
    html5QrCode.stop().then(() => {
      document.getElementById('skeneris').style.display = 'none';
      skenerisAktyvus = false;
    });
  }
}

// ==================== IŠSAUGOJIMAS ====================

async function issaugoti() {
  const vieta = pasirinkta || 'Nenurodyta';
  if (!paskutinisKodas) return alert('Nėra nuskaityto kodo!');
  const { data, laikas } = gautiLaika();
  await fetch('/api/skenavimas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kodas: paskutinisKodas, vieta, data, laikas })
  });
  document.getElementById('rezultatas').style.display = 'none';
  paskutinisKodas = '';
  krautiIrasus();
}

async function issaugotiRankini() {
  const kodas = document.getElementById('rankiniKodas').value.trim();
  const vieta = pasirinkta || 'Nenurodyta';
  if (!kodas) return alert('Įveskite barkodo numerį!');
  const { data, laikas } = gautiLaika();
  await fetch('/api/skenavimas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kodas, vieta, data, laikas })
  });
  document.getElementById('rankiniKodas').value = '';
  krautiIrasus();
}

// ==================== ISTORIJA ====================

async function krautiIrasus() {
  const res = await fetch('/api/skenavimas');
  const data = await res.json();
  const sarasas = document.getElementById('sarasas');
  if (data.length === 0) {
    sarasas.innerHTML = '<p style="color:#888">Nėra įrašų</p>';
    return;
  }
  sarasas.innerHTML = data.map(r => `
    <div class="irasas">
      <div class="irasas-info">
        <strong>${r.kodas}</strong>
        <span>📍 ${r.vieta} &nbsp; 📅 ${r.data} ${r.laikas}</span>
      </div>
      <button onclick="istrinti(${r.id})" class="btn-delete">🗑</button>
    </div>
  `).join('');
}

async function istrinti(id) {
  if (!confirm('Ištrinti šį įrašą?')) return;
  await fetch('/api/skenavimas/' + id, { method: 'DELETE' });
  krautiIrasus();
}

async function tryntiVisus() {
  if (!confirm('Ištrinti VISUS įrašus? Šio veiksmo negalima atšaukti!')) return;
  await fetch('/api/skenavimas', { method: 'DELETE' });
  krautiIrasus();
}

// ==================== EMAIL SIUNTIMAS ====================

async function siustiEmail() {
  if (!pasirinktasEmail) return alert('Pasirinkite el. pašto adresą!');
  const btn = document.getElementById('siustiBtn');
  btn.innerText = '⏳ Siunčiama...';
  btn.disabled = true;
  const res = await fetch('/api/siusti', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: pasirinktasEmail })
  });
  if (res.ok) {
    alert('✅ Išsiųsta sėkmingai!');
  } else {
    alert('❌ Klaida siunčiant!');
  }
  btn.innerText = '📤 Siųsti';
  btn.disabled = false;
}

// ==================== STARTAS ====================
krautiVietas();
krautiIrasus();
krautiEmails();
