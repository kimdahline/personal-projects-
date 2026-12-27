const walkthrough = [
  {
    icon: '▶',
    file: 'your-video.mp4',
    detail: 'A video saved on your device',
    progress: '30%',
    title: 'Choose a video you have permission to use',
    description: 'Select your own recording or a file you are authorized to edit. QuickShrink works with the file on your device.',
  },
  {
    icon: '✂',
    file: 'Trim · 00:08–00:25',
    detail: 'Keep only the part you need',
    progress: '66%',
    title: 'Trim the clip or choose Extract audio',
    description: 'Set optional start and end times, then choose MP3 extraction. A shorter selection can finish sooner.',
  },
  {
    icon: '♫',
    file: 'your-audio.mp3',
    detail: 'Ready to download',
    progress: '100%',
    title: 'Download your result',
    description: 'Save the audio to your device. Before sharing or using it in another post, make sure you have the necessary rights.',
  },
];

let currentStep = 0;
const icon = document.getElementById('demo-icon');
const fileTitle = document.getElementById('demo-file-title');
const fileDetail = document.getElementById('demo-file-detail');
const progress = document.getElementById('demo-progress-fill');
const count = document.getElementById('demo-count');
const title = document.getElementById('demo-title');
const description = document.getElementById('demo-description');
const previous = document.getElementById('demo-previous');
const next = document.getElementById('demo-next');

function renderStep() {
  const step = walkthrough[currentStep];
  icon.textContent = step.icon;
  fileTitle.textContent = step.file;
  fileDetail.textContent = step.detail;
  progress.style.setProperty('--demo-progress', step.progress);
  count.textContent = `STEP ${currentStep + 1} OF ${walkthrough.length}`;
  title.textContent = step.title;
  description.textContent = step.description;
  previous.disabled = currentStep === 0;
  next.textContent = currentStep === walkthrough.length - 1 ? 'Start again' : 'Next step';
}

previous.addEventListener('click', () => {
  if (currentStep > 0) {
    currentStep -= 1;
    renderStep();
  }
});

next.addEventListener('click', () => {
  currentStep = currentStep === walkthrough.length - 1 ? 0 : currentStep + 1;
  renderStep();
});
