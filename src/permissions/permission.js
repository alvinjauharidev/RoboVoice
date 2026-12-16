document.addEventListener('DOMContentLoaded', () => {
  const grantBtn = document.getElementById('grant-btn');
  const statusMsg = document.getElementById('status-msg');

  // Cek jika izin mikrofon sudah aktif
  navigator.permissions.query({ name: 'microphone' }).then((permissionStatus) => {
    if (permissionStatus.state === 'granted') {
      statusMsg.className = 'status-msg success';
      statusMsg.textContent = '✓ Izin mikrofon sudah diaktifkan! Anda dapat menutup tab ini.';
      grantBtn.textContent = 'Izin Sudah Aktif';
    }
  }).catch(() => {});

  grantBtn.addEventListener('click', async () => {
    try {
      statusMsg.className = 'status-msg';
      statusMsg.textContent = 'Meminta izin...';

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Hentikan stream audio segera setelah izin diberikan
      stream.getTracks().forEach(track => track.stop());

      statusMsg.className = 'status-msg success';
      statusMsg.textContent = '✓ Izin mikrofon berhasil diberikan! Anda dapat menutup tab ini dan menggunakan Voice Browser.';
      grantBtn.textContent = 'Izin Berhasil Diaktifkan';
      
      setTimeout(() => {
        window.close();
      }, 2500);

    } catch (err) {
      console.error('Gagal mendapatkan izin mikrofon:', err);
      statusMsg.className = 'status-msg error';
      statusMsg.textContent = '⚠️ Izin ditolak atau mikrofon tidak terdeteksi. Silakan periksa pengaturan browser Anda.';
    }
  });
});
