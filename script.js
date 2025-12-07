/**
 * Loveworld Espana - HLS Video Player
 * Temporary streaming site with HLS.js support
 */

// Configuration
const CONFIG = {
    streamUrl: 'https://cdn3.wowza.com/5/dFdHOWF5bUdxVDY2/lwes/smil:lwespana.smil/playlist.m3u8',
    retryDelay: 5000,
    maxRetries: 3
};

// DOM Elements
const video = document.getElementById('video-player');
const loadingElement = document.getElementById('loading');
const errorElement = document.getElementById('error-message');
const retryButton = document.getElementById('retry-btn');

// State
let hls = null;
let retryCount = 0;

/**
 * Initialize the HLS player
 */
function initPlayer() {
    // Reset state
    retryCount = 0;
    showLoading();
    hideError();

    // Check if HLS.js is supported
    if (Hls.isSupported()) {
        initHlsPlayer();
    } 
    // Check for native HLS support (Safari)
    else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        initNativePlayer();
    } 
    // No HLS support
    else {
        showError('Tu navegador no soporta la reproducción de video HLS. Por favor, usa un navegador moderno como Chrome, Firefox, Safari o Edge.');
    }
}

/**
 * Initialize HLS.js player
 */
function initHlsPlayer() {
    // Destroy existing instance if any
    if (hls) {
        hls.destroy();
    }

    // Create new HLS instance with optimized config
    hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 90,
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        startLevel: -1, // Auto quality selection
        capLevelToPlayerSize: true
    });

    // Load the stream
    hls.loadSource(CONFIG.streamUrl);
    hls.attachMedia(video);

    // Event: Manifest parsed, ready to play
    hls.on(Hls.Events.MANIFEST_PARSED, function(event, data) {
        console.log('Stream loaded with', data.levels.length, 'quality levels');
        hideLoading();
        attemptAutoplay();
    });

    // Event: Error handling
    hls.on(Hls.Events.ERROR, function(event, data) {
        console.error('HLS Error:', data.type, data.details);
        
        if (data.fatal) {
            switch (data.type) {
                case Hls.ErrorTypes.NETWORK_ERROR:
                    handleNetworkError(data);
                    break;
                case Hls.ErrorTypes.MEDIA_ERROR:
                    handleMediaError();
                    break;
                default:
                    showError('Error de reproducción. Por favor, intenta de nuevo.');
                    break;
            }
        }
    });

    // Event: Buffer stalling
    hls.on(Hls.Events.BUFFER_STALLED_ON_SEGMENT, function() {
        console.log('Buffering...');
    });
}

/**
 * Initialize native HLS player (Safari)
 */
function initNativePlayer() {
    video.src = CONFIG.streamUrl;
    
    video.addEventListener('loadedmetadata', function() {
        hideLoading();
        attemptAutoplay();
    });

    video.addEventListener('error', function() {
        showError('No se pudo cargar la transmisión. Por favor, intenta de nuevo más tarde.');
    });

    video.load();
}

/**
 * Handle network errors with retry logic
 */
function handleNetworkError(data) {
    if (retryCount < CONFIG.maxRetries) {
        retryCount++;
        console.log(`Network error, retrying (${retryCount}/${CONFIG.maxRetries})...`);
        
        setTimeout(() => {
            hls.startLoad();
        }, CONFIG.retryDelay);
    } else {
        showError('No se puede conectar a la transmisión. Por favor, verifica tu conexión a internet e intenta de nuevo.');
    }
}

/**
 * Handle media errors
 */
function handleMediaError() {
    console.log('Media error, attempting recovery...');
    hls.recoverMediaError();
}

/**
 * Attempt to autoplay the video
 */
function attemptAutoplay() {
    const playPromise = video.play();
    
    if (playPromise !== undefined) {
        playPromise.then(() => {
            console.log('Autoplay started');
            video.parentElement.classList.add('video-playing');
        }).catch(error => {
            console.log('Autoplay prevented:', error);
            // Autoplay was prevented, user needs to click play
            // This is normal behavior on most browsers
        });
    }
}

/**
 * Show loading indicator
 */
function showLoading() {
    loadingElement.classList.remove('hidden');
}

/**
 * Hide loading indicator
 */
function hideLoading() {
    loadingElement.classList.add('hidden');
}

/**
 * Show error message
 */
function showError(message) {
    hideLoading();
    const errorText = errorElement.querySelector('p');
    if (message && errorText) {
        errorText.textContent = message;
    }
    errorElement.classList.remove('hidden');
}

/**
 * Hide error message
 */
function hideError() {
    errorElement.classList.add('hidden');
}

// Event Listeners
retryButton.addEventListener('click', function() {
    initPlayer();
});

// Video events
video.addEventListener('playing', function() {
    hideLoading();
    video.parentElement.classList.add('video-playing');
});

video.addEventListener('waiting', function() {
    showLoading();
});

video.addEventListener('canplay', function() {
    hideLoading();
});

// Initialize player when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    initPlayer();
});

// Handle visibility change (pause/resume when tab is hidden/shown)
document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'visible' && video.paused) {
        // Optionally auto-resume when tab becomes visible
        // video.play();
    }
});

// Keyboard shortcuts
document.addEventListener('keydown', function(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    
    switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
            e.preventDefault();
            if (video.paused) {
                video.play();
            } else {
                video.pause();
            }
            break;
        case 'f':
            e.preventDefault();
            if (document.fullscreenElement) {
                document.exitFullscreen();
            } else {
                video.parentElement.requestFullscreen();
            }
            break;
        case 'm':
            e.preventDefault();
            video.muted = !video.muted;
            break;
        case 'arrowup':
            e.preventDefault();
            video.volume = Math.min(1, video.volume + 0.1);
            break;
        case 'arrowdown':
            e.preventDefault();
            video.volume = Math.max(0, video.volume - 0.1);
            break;
    }
});
