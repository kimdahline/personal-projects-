const walkthrough = [
  {
    image: "Choose a video you have permission to use.png",
    alt: "File picker showing a video selected from Downloads",
    title: "Choose a video you have permission to use",
    description:
      "Select your own recording or a file you are authorized to edit. QuickShrink works with the file on your device.",
  },
  {
    image: "Trim the clip or choose Extract audio.png",
    alt: "QuickShrink video timeline and processing options",
    title: "Trim the clip or choose Extract audio",
    description:
      "Drag the timeline handles to keep the part you need, or enter start and end times. Choose Extract audio to make an MP3.",
  },
  {
    image: "Download your result.png",
    alt: "QuickShrink selected time range and download area",
    title: "Download your result",
    description:
      "Save the finished file to your device. Before sharing or using it in another post, make sure you have the necessary rights.",
  },
];

let currentStep = 0;
const image = document.getElementById("demo-image");
const imageLink = document.getElementById("demo-image-link");
const count = document.getElementById("demo-count");
const title = document.getElementById("demo-title");
const description = document.getElementById("demo-description");
const previous = document.getElementById("demo-previous");
const next = document.getElementById("demo-next");

function renderStep() {
  const step = walkthrough[currentStep];
  const source = "../images/" + encodeURIComponent(step.image);
  image.src = source;
  image.alt = step.alt;
  imageLink.href = source;
  imageLink.setAttribute(
    "aria-label",
    "View guide image for step " + (currentStep + 1) + " at full size",
  );
  count.textContent = `STEP ${currentStep + 1} OF ${walkthrough.length}`;
  title.textContent = step.title;
  description.textContent = step.description;
  previous.disabled = currentStep === 0;
  next.textContent =
    currentStep === walkthrough.length - 1 ? "Start again" : "Next step";
}

previous.addEventListener("click", () => {
  if (currentStep > 0) {
    currentStep -= 1;
    renderStep();
  }
});

next.addEventListener("click", () => {
  currentStep = currentStep === walkthrough.length - 1 ? 0 : currentStep + 1;
  renderStep();
});

renderStep();
