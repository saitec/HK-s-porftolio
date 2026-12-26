/**
 * A steel spring, drawn as wire. Stretch a picture of a spring and the wire goes fat; this one only
 * opens its turns, so it's the same wire at any length. Seen from above, lit from the top left like
 * everything else.
 */
export function coil(canvas: HTMLCanvasElement, turns: number, r = 5.4, wire = 1.9) {
  const pen = canvas.getContext('2d')!;
  const pad = 3;
  const tall = r * 2 + pad * 2;
  canvas.style.height = `${tall}px`;
  const steps = 14;
  /** One set of strands: the ones underneath, or the ones on top */
  const strands = (long: number, top: boolean) => {
    pen.beginPath();
    for (let i = 0; i < turns; i++) {
      for (let k = 0; k <= steps; k++) {
        const angle = Math.PI * (k / steps + (top ? 0 : 1));
        const x = pad + ((i + angle / (Math.PI * 2)) / turns) * long;
        pen[k ? 'lineTo' : 'moveTo'](x, tall / 2 - Math.cos(angle) * r);
      }
    }
  };
  const metal = (stops: string[]) => {
    const paint = pen.createLinearGradient(0, pad, 0, tall - pad);
    stops.forEach((stop, i) => paint.addColorStop(i / (stops.length - 1), stop));
    return paint;
  };
  const stroke = (paint: string | CanvasGradient, width: number) => {
    pen.strokeStyle = paint;
    pen.lineWidth = width;
    pen.stroke();
  };
  return (long: number) => {
    long = Math.max(4, long);
    const scale = Math.min(3, Math.max(2, devicePixelRatio));
    const wide = long + pad * 2;
    canvas.style.width = `${wide}px`;
    canvas.width = Math.ceil(wide * scale);
    canvas.height = Math.ceil(tall * scale);
    pen.scale(canvas.width / wide, canvas.height / tall);
    pen.lineCap = pen.lineJoin = 'round';
    strands(long, false);
    stroke('#4a4a50', wire);
    stroke(metal(['#9a9aa1', '#77777e', '#5c5c63']), wire * 0.62);
    strands(long, true);
    stroke('#56565d', wire + 0.35);
    stroke(metal(['#ffffff', '#dcdce1', '#a9a9b0', '#7b7b83']), wire * 0.8);
    pen.translate(-0.25, -0.3);
    stroke(metal(['#ffffff', '#ffffffd0', '#ffffff30']), wire * 0.3);
  };
}
