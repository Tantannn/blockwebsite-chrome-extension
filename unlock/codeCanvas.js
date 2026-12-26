const between = (min, max) => min + Math.random() * (max - min);

const drawNoiseLine = (context, width, height) => {
  context.beginPath();
  context.moveTo(0, between(0, height));
  context.bezierCurveTo(
    width / 3, between(0, height),
    (width * 2) / 3, between(0, height),
    width, between(0, height),
  );
  context.lineWidth = between(1, 2.5);
  context.stroke();
};

export const drawCode = (canvas, code) => {
  const context = canvas.getContext("2d");
  const { width, height } = canvas;
  const color = getComputedStyle(canvas).color;
  const step = width / (code.length + 1);

  context.clearRect(0, 0, width, height);
  context.fillStyle = color;
  context.strokeStyle = color;
  context.textAlign = "center";
  context.textBaseline = "middle";

  [...code].forEach((letter, index) => {
    context.save();
    context.translate(step * (index + 1), height / 2 + between(-18, 18));
    context.rotate(between(-0.45, 0.45));
    context.transform(1, between(-0.2, 0.2), between(-0.3, 0.3), 1, 0, 0);
    context.font = `${between(38, 52)}px Georgia, serif`;
    context.fillText(letter, 0, 0);
    context.restore();
  });

  context.globalAlpha = 0.6;
  for (let i = 0; i < 6; i += 1) drawNoiseLine(context, width, height);
  for (let i = 0; i < 150; i += 1) context.fillRect(between(0, width), between(0, height), 2, 2);
  context.globalAlpha = 1;
};
