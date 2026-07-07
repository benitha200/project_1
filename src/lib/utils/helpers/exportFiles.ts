import html2canvas from 'html2canvas';
import JsPDF from 'jspdf';

const exportToFile = async (
  element: HTMLElement | null,
  filename?: string,
  ignoreElements?: Element[],
  isPdf?: boolean,
  type?: 'image/png' | 'image/jpeg',
  format?: 'png' | 'jpeg',
) => {
  if (!element) return;

  const canvas = await html2canvas(element, {
    ignoreElements: (element) => !!ignoreElements?.includes(element),
  });

  const data = canvas.toDataURL(type);

  if (isPdf) {
    const pdf = new JsPDF({orientation: "landscape"});
    pdf.setProperties({
      title: `${filename || 'report'}`
    })
    pdf.text(`${filename || 'report'}`, 150, 12);
    const imgProperties = pdf.getImageProperties(data);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight =
      (imgProperties.height * pdfWidth) / imgProperties.width;

    pdf.addImage(data, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save(`${filename || 'report'}.pdf`);
    return;
  }

  const link = document.createElement('a');

  if (typeof link.download === 'string') {
    link.href = data;
    link.download = `${filename || 'report'}.${format || 'png'}`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } else {
    window.open(data);
  }
};

export default exportToFile;
