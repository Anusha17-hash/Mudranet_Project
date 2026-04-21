let webcamStream = null;
let currentImage = null;

const uploadArea = document.getElementById('uploadArea');
const imageInput = document.getElementById('imageInput');
const webcam = document.getElementById('webcam');
const canvas = document.getElementById('canvas');
const webcamPlaceholder = document.getElementById('webcamPlaceholder');
const startWebcamBtn = document.getElementById('startWebcam');
const captureBtn = document.getElementById('captureBtn');
const stopWebcamBtn = document.getElementById('stopWebcam');
const previewImage = document.getElementById('previewImage');
const previewContainer = document.getElementById('previewContainer');
const identifyBtn = document.getElementById('identifyBtn');
const loader = document.getElementById('loader');
const resultCard = document.getElementById('resultCard');
const speakBtn = document.getElementById('speakBtn');

uploadArea.addEventListener('click', () => {
    imageInput.click();
});

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '#34d399';
    uploadArea.style.background = 'rgba(16, 185, 129, 0.2)';
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.style.borderColor = '#10b981';
    uploadArea.style.background = 'rgba(16, 185, 129, 0.05)';
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '#10b981';
    uploadArea.style.background = 'rgba(16, 185, 129, 0.05)';

    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
        handleImageFile(file);
    }
});

imageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        handleImageFile(file);
    }
});

function handleImageFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        currentImage = file;
        showPreview(e.target.result);
        identifyBtn.disabled = false;
        resultCard.style.display = 'none';
    };
    reader.readAsDataURL(file);
}

function showPreview(imageSrc) {
    const placeholder = previewContainer.querySelector('.preview-placeholder');
    if (placeholder) {
        placeholder.style.display = 'none';
    }
    previewImage.src = imageSrc;
    previewImage.hidden = false;
    previewImage.style.animation = 'fadeIn 0.5s ease-out';
}

startWebcamBtn.addEventListener('click', async () => {
    try {
        webcamStream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: 'user'
            }
        });

        webcam.srcObject = webcamStream;
        webcam.classList.add('active');
        webcamPlaceholder.style.display = 'none';

        startWebcamBtn.disabled = true;
        captureBtn.disabled = false;
        stopWebcamBtn.disabled = false;

        showNotification('Webcam started successfully!', 'success');
    } catch (error) {
        console.error('Error accessing webcam:', error);
        showNotification('Failed to access webcam. Please check permissions.', 'error');
    }
});

captureBtn.addEventListener('click', () => {
    canvas.width = webcam.videoWidth;
    canvas.height = webcam.videoHeight;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(webcam, 0, 0);

    canvas.toBlob((blob) => {
        currentImage = new File([blob], 'webcam-capture.jpg', { type: 'image/jpeg' });
        const imageSrc = canvas.toDataURL('image/jpeg');
        showPreview(imageSrc);
        identifyBtn.disabled = false;
        resultCard.style.display = 'none';

        addCaptureEffect();
        showNotification('Image captured successfully!', 'success');
    }, 'image/jpeg', 0.95);
});

function addCaptureEffect() {
    const effect = document.createElement('div');
    effect.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: white;
        pointer-events: none;
        z-index: 9999;
        animation: flash 0.3s ease-out;
    `;
    document.body.appendChild(effect);

    const style = document.createElement('style');
    style.textContent = `
        @keyframes flash {
            0% { opacity: 0.8; }
            100% { opacity: 0; }
        }
    `;
    document.head.appendChild(style);

    setTimeout(() => {
        document.body.removeChild(effect);
        document.head.removeChild(style);
    }, 300);
}

stopWebcamBtn.addEventListener('click', () => {
    if (webcamStream) {
        webcamStream.getTracks().forEach(track => track.stop());
        webcam.srcObject = null;
        webcam.classList.remove('active');
        webcamPlaceholder.style.display = 'flex';

        startWebcamBtn.disabled = false;
        captureBtn.disabled = true;
        stopWebcamBtn.disabled = true;

        showNotification('Webcam stopped', 'info');
    }
});

identifyBtn.addEventListener('click', async () => {
    if (!currentImage) {
        showNotification('Please select or capture an image first', 'error');
        return;
    }

    loader.classList.add('active');
    resultCard.style.display = 'none';

    try {
        const formData = new FormData();
        formData.append('image', currentImage);

        const response = await fetch('/predict', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error('Prediction failed');
        }

        const data = await response.json();

        setTimeout(() => {
            displayResult(data);
            loader.classList.remove('active');
        }, 800);

    } catch (error) {
        console.error('Error:', error);
        loader.classList.remove('active');
        showNotification('Failed to identify mudra. Please try again.', 'error');
    }
});

function displayResult(data) {
    document.getElementById('mudraName').textContent = data.mudra;
    document.getElementById('mudraMeaning').textContent = data.meaning;
    document.getElementById('mudraDescription').textContent = data.description || data.meaning;
    document.getElementById('confidenceText').textContent = data.confidence;

    const confidenceValue = parseInt(data.confidence);
    const confidenceFill = document.getElementById('confidenceFill');
    confidenceFill.style.width = '0%';

    resultCard.style.display = 'block';
    resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    setTimeout(() => {
        confidenceFill.style.width = confidenceValue + '%';
    }, 100);

    if (confidenceValue > 70) {
        speakResult(data.mudra, data.meaning);
    }
}

speakBtn.addEventListener('click', () => {
    const mudraName = document.getElementById('mudraName').textContent;
    const mudraMeaning = document.getElementById('mudraMeaning').textContent;
    speakResult(mudraName, mudraMeaning);
});

function speakResult(mudraName, meaning) {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();

        const text = `The identified mudra is ${mudraName}. ${meaning}`;
        const utterance = new SpeechSynthesisUtterance(text);

        utterance.rate = 0.9;
        utterance.pitch = 1;
        utterance.volume = 1;

        utterance.onstart = () => {
            speakBtn.innerHTML = '<span class="btn-icon">🔇</span> Speaking...';
            speakBtn.style.background = 'linear-gradient(135deg, #6d28d9 0%, #5b21b6 100%)';
        };

        utterance.onend = () => {
            speakBtn.innerHTML = '<span class="btn-icon">🔊</span> Speak Result';
            speakBtn.style.background = 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)';
        };

        utterance.onerror = () => {
            showNotification('Speech synthesis failed', 'error');
            speakBtn.innerHTML = '<span class="btn-icon">🔊</span> Speak Result';
            speakBtn.style.background = 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)';
        };

        window.speechSynthesis.speak(utterance);
    } else {
        showNotification('Speech synthesis not supported in this browser', 'error');
    }
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');

    const colors = {
        success: '#10b981',
        error: '#ef4444',
        info: '#3b82f6'
    };

    const icons = {
        success: '✓',
        error: '✕',
        info: 'ℹ'
    };

    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${colors[type]};
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 10px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        z-index: 10000;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        animation: slideInRight 0.3s ease-out;
    `;

    notification.innerHTML = `
        <span style="font-size: 1.2rem;">${icons[type]}</span>
        <span>${message}</span>
    `;

    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideInRight {
            from {
                transform: translateX(400px);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
    `;
    document.head.appendChild(style);

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideInRight 0.3s ease-out reverse';
        setTimeout(() => {
            document.body.removeChild(notification);
            document.head.removeChild(style);
        }, 300);
    }, 3000);
}

window.addEventListener('beforeunload', () => {
    if (webcamStream) {
        webcamStream.getTracks().forEach(track => track.stop());
    }
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
    }
});

document.addEventListener('DOMContentLoaded', () => {
    const elements = document.querySelectorAll('.card');
    elements.forEach((el, index) => {
        el.style.animationDelay = `${index * 0.1}s`;
    });
});
