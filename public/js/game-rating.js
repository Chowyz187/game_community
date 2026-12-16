document.addEventListener("input", (event) => {
  const slider = event.target.closest("[data-rating-slider]");
  if (!slider) return;

  const key = slider.dataset.ratingSlider;
  const output = document.querySelector(`[data-rating-value="${key}"]`);
  if (output) output.textContent = slider.value;
});