// DOM 요소들
const apiKeyInput = document.getElementById('apiKey');
const saveApiKeyBtn = document.getElementById('saveApiKey');
const topicTextarea = document.getElementById('topic');
const styleButtons = document.querySelectorAll('.style-btn');
const generateBtn = document.getElementById('generateBtn');
const outputSection = document.getElementById('outputSection');
const loading = document.getElementById('loading');
const lyricsDiv = document.getElementById('lyrics');
const styleDiv = document.getElementById('style');
const sunoFormatDiv = document.getElementById('sunoFormat');
const copyBtn = document.getElementById('copyBtn');

// 선택된 스타일
let selectedStyle = '';

// 페이지 로드 시 저장된 API 키 불러오기
document.addEventListener('DOMContentLoaded', function() {
    loadApiKey();
    setupEventListeners();
});

// 이벤트 리스너 설정
function setupEventListeners() {
    // API 키 저장 버튼
    saveApiKeyBtn.addEventListener('click', saveApiKey);
    
    // 스타일 버튼들
    styleButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            // 기존 선택 해제
            styleButtons.forEach(b => b.classList.remove('active'));
            // 현재 버튼 선택
            btn.classList.add('active');
            selectedStyle = btn.dataset.style;
        });
    });
    
    // 가사 생성 버튼
    generateBtn.addEventListener('click', generateLyrics);
    
    // 복사 버튼
    copyBtn.addEventListener('click', copyToClipboard);
}

// API 키 저장
function saveApiKey() {
    const apiKey = apiKeyInput.value.trim();
    if (!apiKey) {
        showNotification('API 키를 입력해주세요.', 'error');
        return;
    }
    
    localStorage.setItem('geminiApiKey', apiKey);
    showNotification('API 키가 저장되었습니다!', 'success');
}

// 저장된 API 키 불러오기
function loadApiKey() {
    const savedApiKey = localStorage.getItem('geminiApiKey');
    if (savedApiKey) {
        apiKeyInput.value = savedApiKey;
    }
}

// 가사 생성
async function generateLyrics() {
    const apiKey = apiKeyInput.value.trim();
    const topic = topicTextarea.value.trim();
    
    // 입력 검증
    if (!apiKey) {
        showNotification('API 키를 입력해주세요.', 'error');
        return;
    }
    
    if (!topic) {
        showNotification('주제나 내용을 입력해주세요.', 'error');
        return;
    }
    
    // UI 상태 변경
    generateBtn.disabled = true;
    loading.style.display = 'block';
    outputSection.style.display = 'none';
    
    try {
        const result = await callGeminiAPI(apiKey, topic, selectedStyle);
        displayResults(result);
        showNotification('가사가 성공적으로 생성되었습니다!', 'success');
    } catch (error) {
        console.error('Error generating lyrics:', error);
        showNotification('가사 생성 중 오류가 발생했습니다. API 키를 확인해주세요.', 'error');
    } finally {
        generateBtn.disabled = false;
        loading.style.display = 'none';
    }
}

// Gemini API 호출
async function callGeminiAPI(apiKey, topic, style) {
    const model = 'gemini-2.5-flash-preview-05-20';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    
    let prompt = `다음 주제나 내용을 바탕으로 한국어 노래 가사를 작성해주세요:

주제/내용: ${topic}

요구사항:
1. 감정적이고 매력적인 가사를 작성해주세요
2. 후렴구(코러스)가 포함된 완성도 높은 가사를 만들어주세요
3. 한국어로 자연스럽게 작성해주세요
4. 가사는 3-4절 정도로 구성해주세요

출력 형식:
[가사]
(여기에 가사를 작성)

[추천 스타일]
(이 가사에 어울리는 음악 스타일과 이유를 설명)

[SUNO AI 포맷]
(가사와 스타일을 SUNO AI에서 사용할 수 있는 형식으로 정리)`;

    if (style) {
        prompt += `\n\n추가 요청: ${style} 스타일로 가사를 작성해주세요.`;
    }
    
    const requestBody = {
        contents: [{
            parts: [{
                text: prompt
            }]
        }],
        generationConfig: {
            temperature: 0.8,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 2048
        }
    };
    
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
    });
    
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`API Error: ${errorData.error?.message || 'Unknown error'}`);
    }
    
    const data = await response.json();
    const generatedText = data.candidates[0].content.parts[0].text;
    
    return parseGeneratedText(generatedText);
}

// 생성된 텍스트 파싱
function parseGeneratedText(text) {
    const result = {
        lyrics: '',
        style: '',
        sunoFormat: ''
    };
    
    // 가사 추출
    const lyricsMatch = text.match(/\[가사\](.*?)(?=\[|$)/s);
    if (lyricsMatch) {
        result.lyrics = lyricsMatch[1].trim();
    }
    
    // 추천 스타일 추출
    const styleMatch = text.match(/\[추천 스타일\](.*?)(?=\[|$)/s);
    if (styleMatch) {
        result.style = styleMatch[1].trim();
    }
    
    // SUNO AI 포맷 추출
    const sunoMatch = text.match(/\[SUNO AI 포맷\](.*?)(?=\[|$)/s);
    if (sunoMatch) {
        result.sunoFormat = sunoMatch[1].trim();
    }
    
    // 파싱이 실패한 경우 전체 텍스트를 가사로 사용
    if (!result.lyrics && !result.style && !result.sunoFormat) {
        result.lyrics = text;
        result.style = 'AI가 추천하는 스타일';
        result.sunoFormat = `가사: ${text}\n스타일: 팝`;
    }
    
    return result;
}

// 결과 표시
function displayResults(result) {
    lyricsDiv.textContent = result.lyrics || '가사를 생성할 수 없습니다.';
    styleDiv.textContent = result.style || '스타일 정보를 생성할 수 없습니다.';
    sunoFormatDiv.textContent = result.sunoFormat || 'SUNO 포맷을 생성할 수 없습니다.';
    
    outputSection.style.display = 'block';
    
    // 결과 섹션으로 스크롤
    outputSection.scrollIntoView({ behavior: 'smooth' });
}

// 클립보드에 복사
async function copyToClipboard() {
    const fullContent = `[가사]\n${lyricsDiv.textContent}\n\n[추천 스타일]\n${styleDiv.textContent}\n\n[SUNO AI 포맷]\n${sunoFormatDiv.textContent}`;
    
    try {
        await navigator.clipboard.writeText(fullContent);
        showNotification('클립보드에 복사되었습니다!', 'success');
    } catch (err) {
        // fallback for older browsers
        const textArea = document.createElement('textarea');
        textArea.value = fullContent;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showNotification('클립보드에 복사되었습니다!', 'success');
    }
}

// 알림 표시
function showNotification(message, type = 'info') {
    // 기존 알림 제거
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    // 새 알림 생성
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas ${getNotificationIcon(type)}"></i>
            <span>${message}</span>
        </div>
    `;
    
    // 스타일 적용
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#00b894' : type === 'error' ? '#e17055' : '#74b9ff'};
        color: white;
        padding: 15px 20px;
        border-radius: 10px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 1000;
        transform: translateX(100%);
        transition: transform 0.3s ease;
        max-width: 300px;
        font-weight: 500;
    `;
    
    document.body.appendChild(notification);
    
    // 애니메이션
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    // 자동 제거
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 300);
    }, 3000);
}

// 알림 아이콘 선택
function getNotificationIcon(type) {
    switch (type) {
        case 'success': return 'fa-check-circle';
        case 'error': return 'fa-exclamation-circle';
        default: return 'fa-info-circle';
    }
}

// Enter 키로 가사 생성
topicTextarea.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && e.ctrlKey) {
        e.preventDefault();
        generateLyrics();
    }
});

// API 키 입력 필드에서 Enter 키로 저장
apiKeyInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
        e.preventDefault();
        saveApiKey();
    }
});

// 페이지 새로고침 시 스타일 버튼 상태 복원
window.addEventListener('beforeunload', function() {
    if (selectedStyle) {
        localStorage.setItem('selectedStyle', selectedStyle);
    }
});

// 페이지 로드 시 스타일 버튼 상태 복원
document.addEventListener('DOMContentLoaded', function() {
    const savedStyle = localStorage.getItem('selectedStyle');
    if (savedStyle) {
        const styleBtn = document.querySelector(`[data-style="${savedStyle}"]`);
        if (styleBtn) {
            styleBtn.classList.add('active');
            selectedStyle = savedStyle;
        }
    }
}); 