/* ============================================================
   FINDER MUSIC — Logic
   Landing, Quick Look, folder nav, playback, unlock.
   No click sounds. No synthetic audio feedback.
   ============================================================ */

(() => {
  'use strict';

  // ── DOM refs ──
  const landingWindow   = document.getElementById('landingWindow');
  const readmeFile      = document.getElementById('readmeFile');
  const readmeOverlay   = document.getElementById('readmeOverlay');
  const readmeClose     = document.getElementById('readmeClose');
  const readmeEnterBtn  = document.getElementById('readmeEnterBtn');
  const finderWindow    = document.getElementById('finderWindow');
  const sidebar         = document.getElementById('sidebar');
  const folderBleues    = document.getElementById('folderBleues');
  const folderProchain  = document.getElementById('folderProchain');
  const panelBleues     = document.getElementById('folder-les-notes-bleues');
  const panelProchain   = document.getElementById('folder-prochain-album');
  const toolbarTitle    = document.getElementById('toolbarTitle');
  const windowTitle     = document.getElementById('windowTitle');
  const statusItems     = document.getElementById('statusItems');
  const statusPlaying   = document.getElementById('statusPlaying');
  const statusTrackName = document.getElementById('statusTrackName');
  const unlockProgress  = document.getElementById('unlockProgress');
  const unlockBarFill   = document.getElementById('unlockBarFill');
  const unlockText      = document.getElementById('unlockText');
  const lockBadge       = document.getElementById('lockBadge');
  const greenDot        = document.getElementById('greenDot');
  const mobileMenuBtn   = document.getElementById('mobileMenuBtn');
  const sidebarCloseBtn = document.getElementById('sidebarCloseMobile');

  // Quick Look (audio)
  const qlOverlay       = document.getElementById('qlOverlay');
  const qlClose         = document.getElementById('qlClose');
  const qlTitle         = document.getElementById('qlTitle');
  const qlTrackName     = document.getElementById('qlTrackName');
  const qlTrackMeta     = document.getElementById('qlTrackMeta');
  const qlProgressFill  = document.getElementById('qlProgressFill');
  const qlTimeElapsed   = document.getElementById('qlTimeElapsed');
  const qlTimeDuration  = document.getElementById('qlTimeDuration');
  const qlMetaDuration  = document.getElementById('qlMetaDuration');
  const qlMetaSize      = document.getElementById('qlMetaSize');
  const qlPlayBtn       = document.getElementById('qlPlayBtn');
  const qlIconPlay      = qlPlayBtn.querySelector('.ql-icon-play');
  const qlIconPause     = qlPlayBtn.querySelector('.ql-icon-pause');

  // ── Audio element (shared, reused for all tracks) ──
  const audio = new Audio();
  audio.preload = 'metadata';

  // ── State ──
  let currentFolder    = 'les-notes-bleues';
  let currentTrackId   = null;
  let currentAudioSrc  = null;
  let useRealAudio     = false;
  let isPlaying        = false;
  let playTimer        = null;
  let playElapsed      = 0;
  const FALLBACK_DURATION = 8; // seconds when no real audio
  const REQUIRED       = 3;
  const listenedSet    = new Set();
  let albumUnlocked    = false;
  let isMaximized      = false;

  // ============================================================
  // 1. LANDING — README.md
  // ============================================================

  readmeFile.addEventListener('click', () => {
    readmeOverlay.classList.add('active');
  });

  readmeClose.addEventListener('click', () => {
    readmeOverlay.classList.remove('active');
  });

  readmeOverlay.addEventListener('click', (e) => {
    if (e.target === readmeOverlay) readmeOverlay.classList.remove('active');
  });

  readmeEnterBtn.addEventListener('click', () => {
    readmeOverlay.classList.remove('active');
    landingWindow.classList.add('fade-out');
    setTimeout(() => {
      landingWindow.classList.add('hidden');
      landingWindow.classList.remove('fade-out');
      finderWindow.classList.remove('hidden');
      finderWindow.classList.add('fade-in');
      setTimeout(() => finderWindow.classList.remove('fade-in'), 400);
    }, 300);
  });

  // ============================================================
  // 2. FOLDER NAVIGATION
  // ============================================================

  function switchFolder(folder) {
    if (folder === currentFolder) return;
    currentFolder = folder;

    document.querySelectorAll('.sidebar-item').forEach(el => el.classList.remove('active'));

    if (folder === 'les-notes-bleues') {
      folderBleues.classList.add('active');
      panelBleues.classList.add('visible');
      panelProchain.classList.remove('visible');
      toolbarTitle.textContent = 'Les notes bleues';
      windowTitle.textContent = 'Finder - morceaux rafael';
      statusItems.textContent = '5 \u00e9l\u00e9ments';
    } else {
      folderProchain.classList.add('active');
      panelProchain.classList.add('visible');
      panelBleues.classList.remove('visible');
      toolbarTitle.textContent = 'Prochain album ???';
      windowTitle.textContent = 'Finder - morceaux rafael';
      statusItems.textContent = '7 \u00e9l\u00e9ments';
    }

    const panel = folder === 'les-notes-bleues' ? panelBleues : panelProchain;
    panel.style.animation = 'none';
    void panel.offsetWidth;
    panel.style.animation = '';

    sidebar.classList.remove('open');
  }

  folderBleues.addEventListener('click', () => switchFolder('les-notes-bleues'));
  folderProchain.addEventListener('click', () => switchFolder('prochain-album'));

  // ============================================================
  // 3. QUICK LOOK — Audio preview (real audio with fallback)
  // ============================================================

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  }

  /** Get the effective duration: real audio duration or fallback */
  function getTrackDuration() {
    if (useRealAudio && audio.duration && isFinite(audio.duration)) {
      return audio.duration;
    }
    return FALLBACK_DURATION;
  }

  function openQuickLook(trackId) {
    const row = document.querySelector(`.file-row[data-track="${trackId}"]`);
    if (!row) return;

    // Stop any current playback
    pausePlayback();

    const name = row.dataset.trackname || row.querySelector('.file-name').textContent;
    const duration = row.dataset.duration || '--';
    const size = row.dataset.size || '--';
    const audioSrc = row.dataset.audio || null;

    currentTrackId = trackId;
    currentAudioSrc = audioSrc;
    isPlaying = false;
    playElapsed = 0;
    useRealAudio = false;

    qlTitle.textContent = name + '.mp3';
    qlTrackName.textContent = name;
    qlTrackMeta.textContent = 'Document audio MP3 - ' + size;
    qlMetaDuration.textContent = duration;
    qlMetaSize.textContent = size;
    qlTimeElapsed.textContent = '0:00';
    qlProgressFill.style.width = '0%';
    qlIconPlay.style.display = '';
    qlIconPause.style.display = 'none';

    // Try loading real audio file
    if (audioSrc) {
      audio.src = audioSrc;
      audio.load();
      audio.addEventListener('loadedmetadata', function onMeta() {
        audio.removeEventListener('loadedmetadata', onMeta);
        useRealAudio = true;
        // Update duration display with real duration
        qlTimeDuration.textContent = formatTime(audio.duration);
        qlMetaDuration.textContent = formatTime(audio.duration);
      }, { once: true });
      audio.addEventListener('error', function onErr() {
        audio.removeEventListener('error', onErr);
        useRealAudio = false;
        qlTimeDuration.textContent = formatTime(FALLBACK_DURATION);
      }, { once: true });
    } else {
      qlTimeDuration.textContent = formatTime(FALLBACK_DURATION);
    }

    // Selection state
    document.querySelectorAll('.file-row.selected').forEach(r => r.classList.remove('selected'));
    row.classList.add('selected');

    qlOverlay.classList.add('active');
  }

  function closeQuickLook() {
    pausePlayback();
    qlOverlay.classList.remove('active');
    document.querySelectorAll('.file-row.selected').forEach(r => r.classList.remove('selected'));
    currentTrackId = null;
    currentAudioSrc = null;
  }

  function togglePlayback() {
    if (isPlaying) pausePlayback();
    else resumePlayback();
  }

  function resumePlayback() {
    if (!currentTrackId) return;
    isPlaying = true;
    qlIconPlay.style.display = 'none';
    qlIconPause.style.display = '';

    const row = document.querySelector(`.file-row[data-track="${currentTrackId}"]`);
    statusTrackName.textContent = row ? row.dataset.trackname : '';
    statusPlaying.classList.add('visible');

    if (useRealAudio) {
      // Real audio playback
      audio.play().catch(() => {
        // If play fails, fall back to simulated
        useRealAudio = false;
        startSimulatedPlayback();
      });

      // Update progress from real audio position
      playTimer = setInterval(() => {
        if (!audio.duration || !isFinite(audio.duration)) return;
        const pct = (audio.currentTime / audio.duration) * 100;
        qlProgressFill.style.width = pct + '%';
        qlTimeElapsed.textContent = formatTime(audio.currentTime);
      }, 200);

      // Handle track ending
      audio.onended = () => {
        onTrackFinished(currentTrackId);
        pausePlayback();
        qlProgressFill.style.width = '100%';
        qlTimeElapsed.textContent = formatTime(audio.duration);
      };
    } else {
      startSimulatedPlayback();
    }
  }

  /** Fallback: simulated timer-based playback when no audio file */
  function startSimulatedPlayback() {
    playTimer = setInterval(() => {
      playElapsed += 0.25;
      const dur = FALLBACK_DURATION;
      const pct = Math.min((playElapsed / dur) * 100, 100);
      qlProgressFill.style.width = pct + '%';
      qlTimeElapsed.textContent = formatTime(playElapsed);

      if (playElapsed >= dur) {
        onTrackFinished(currentTrackId);
        pausePlayback();
        qlProgressFill.style.width = '100%';
        qlTimeElapsed.textContent = formatTime(dur);
      }
    }, 250);
  }

  function pausePlayback() {
    isPlaying = false;
    if (playTimer) clearInterval(playTimer);
    playTimer = null;

    if (useRealAudio) {
      audio.pause();
      audio.onended = null;
    }

    qlIconPlay.style.display = '';
    qlIconPause.style.display = 'none';
    statusPlaying.classList.remove('visible');
  }

  qlClose.addEventListener('click', closeQuickLook);
  qlOverlay.addEventListener('click', (e) => {
    if (e.target === qlOverlay) closeQuickLook();
  });
  qlPlayBtn.addEventListener('click', togglePlayback);

  // ============================================================
  // 4. FILE ROW CLICKS
  // ============================================================

  document.addEventListener('click', (e) => {
    const row = e.target.closest('.file-row');
    if (!row) return;
    if (row.classList.contains('locked-track') && !row.classList.contains('unlocked')) return;

    const trackId = row.dataset.track;
    if (!trackId) return;

    if (qlOverlay.classList.contains('active') && currentTrackId !== trackId) {
      pausePlayback();
      playElapsed = 0;
    }

    openQuickLook(trackId);
  });

  // ============================================================
  // 5. UNLOCK LOGIC
  // ============================================================

  function onTrackFinished(trackId) {
    const row = document.querySelector(`.file-row[data-track="${trackId}"]`);
    if (!row || !row.dataset.unlock) return;

    listenedSet.add(trackId);
    const check = document.getElementById(`check-${trackId}`);
    if (check) check.classList.add('visible');
    updateUnlockProgress();
  }

  function updateUnlockProgress() {
    const count = listenedSet.size;
    const pct = Math.min((count / REQUIRED) * 100, 100);
    unlockBarFill.style.width = pct + '%';

    if (count >= REQUIRED && !albumUnlocked) {
      doUnlock();
    } else {
      const r = REQUIRED - count;
      unlockText.textContent = r === 1
        ? 'Plus qu\'1 titre \u00e0 \u00e9couter...'
        : `${r} titre${r > 1 ? 's' : ''} \u00e0 \u00e9couter pour d\u00e9bloquer l'album`;
    }
  }

  // SVG template for the neutral audio file icon used after unlock
  const audioIconSvg = `
    <rect width="18" height="18" rx="4" fill="#E8E8ED"/>
    <g fill="#8E8E93">
      <ellipse cx="5.8" cy="12.8" rx="2" ry="1.5" transform="rotate(-20 5.8 12.8)"/>
      <ellipse cx="12.2" cy="11.2" rx="2" ry="1.5" transform="rotate(-20 12.2 11.2)"/>
      <rect x="7.2" y="4" width="1" height="9.2" rx="0.4"/>
      <rect x="13.6" y="2.8" width="1" height="8.8" rx="0.4"/>
      <polygon points="7.2,4 14.6,2.8 14.6,4.8 7.2,6"/>
    </g>
  `;

  function doUnlock() {
    albumUnlocked = true;
    unlockProgress.classList.add('hidden');
    lockBadge.classList.add('unlocked');

    const lockedTracks = document.querySelectorAll('.locked-track');
    const revealData = [
      { num: 2, name: 'Partir \u00e0 l\'aube', size: '9,2 Mo' },
      { num: 5, name: 'Saint sauveur', size: '8,8 Mo' },
      { num: 6, name: 'Philom\u00e8ne', size: '11,7 Mo' },
      { num: 7, name: 'Mes derniers vers (feat Alexia)', size: '15,3 Mo' }
    ];

    lockedTracks.forEach((track, i) => {
      track.classList.add('unlocked');
      const data = revealData[i];
      if (!data) return;

      setTimeout(() => {
        const nameEl = track.querySelector('.file-name');
        const sizeEl = track.querySelector('.file-cell-size');
        const iconSvg = track.querySelector('.file-icon-svg');

        if (nameEl) nameEl.textContent = data.num + ' - ' + data.name + '.mp3';
        if (sizeEl) sizeEl.textContent = data.size;
        if (track.dataset) {
          track.dataset.trackname = data.name;
          track.dataset.size = data.size;
        }

        if (iconSvg) {
          iconSvg.classList.remove('locked-file-icon');
          iconSvg.innerHTML = audioIconSvg;
        }
      }, 400 + i * 120);
    });

    panelProchain.classList.add('celebrate');
    setTimeout(() => panelProchain.classList.remove('celebrate'), 1000);

    // Update folder icon to blue
    const folderPath = folderProchain.querySelector('svg path');
    if (folderPath) folderPath.setAttribute('fill', '#3B9CF6');
  }

  // ============================================================
  // 6. WINDOW MAXIMIZE / RESTORE (green dot)
  // ============================================================

  greenDot.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isMaximized) {
      finderWindow.classList.remove('maximized');
      isMaximized = false;
    } else {
      finderWindow.classList.add('maximized');
      isMaximized = true;
    }
  });

  // ============================================================
  // 7. KEYBOARD SHORTCUTS
  // ============================================================

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (qlOverlay.classList.contains('active')) {
        closeQuickLook();
      } else if (readmeOverlay.classList.contains('active')) {
        readmeOverlay.classList.remove('active');
      }
    }

    if (e.key === ' ' && qlOverlay.classList.contains('active')) {
      e.preventDefault();
      togglePlayback();
    }
  });

  // ============================================================
  // 8. MOBILE
  // ============================================================

  mobileMenuBtn.addEventListener('click', () => sidebar.classList.toggle('open'));
  sidebarCloseBtn.addEventListener('click', () => sidebar.classList.remove('open'));

  document.addEventListener('click', (e) => {
    if (window.innerWidth > 640) return;
    if (!sidebar.contains(e.target) && !mobileMenuBtn.contains(e.target)) {
      sidebar.classList.remove('open');
    }
  });

  // ── Init ──
  updateUnlockProgress();

})();
