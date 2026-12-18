// Дасгалын алхмын бичвэрийг мөрөөр салгана. Үгийг өөрчлөхгүй: зөвхөн мөрийн эхний «-» тэмдгийг цэг болгож харуулна.
export interface StepLine {
  text: string;
  bullet: boolean;
}

export function stepLines(steps: string): StepLine[] {
  return steps
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((l) => (/^-\s*/.test(l) ? { text: l.replace(/^-\s*/, ''), bullet: true } : { text: l, bullet: false }));
}
