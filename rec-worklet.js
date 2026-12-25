// Hands the microphone's sound to the page, with the exact time each piece was heard.
registerProcessor('grab', class extends AudioWorkletProcessor {
  process([input]) {
    if (input[0]) this.port.postMessage({ at: currentFrame, data: input[0].slice() });
    return true;
  }
});
