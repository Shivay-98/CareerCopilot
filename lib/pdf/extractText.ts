import * as pdfjsLib from "pdfjs-dist";

export async function extractTextFromPdf(
  buffer: Buffer
): Promise<string> {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
  });

  const pdf = await loadingTask.promise;

  let text = "";

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);

    const content = await page.getTextContent();

    const pageText = content.items
      .map((item: any) => item.str || "")
      .join(" ");

    text += pageText + "\n";
  }

  text = text
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!text || text.length < 50) {
    throw new Error(
      "Could not extract readable text from this PDF. Make sure it is not a scanned or image-only document."
    );
  }

  return text;
}