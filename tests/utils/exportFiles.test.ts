import exportToFile from 'lib/utils/helpers/exportFiles';

jest.mock('html2canvas', () =>
  jest.fn().mockResolvedValue({
    toDataURL: jest.fn().mockReturnValue('data:image/png;base64,mock'),
  })
);

jest.mock('jspdf', () => {
  const mockPdf = {
    setProperties: jest.fn(),
    text: jest.fn(),
    getImageProperties: jest.fn().mockReturnValue({ width: 100, height: 100 }),
    internal: { pageSize: { getWidth: () => 200 } },
    addImage: jest.fn(),
    save: jest.fn(),
  };
  return jest.fn(() => mockPdf);
});

const html2canvas = require('html2canvas');
const JsPDF = require('jspdf');

describe('exportFiles', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns early when element is null', async () => {
    await exportToFile(null);
    expect(html2canvas).not.toHaveBeenCalled();
  });

  it('returns early when element is undefined', async () => {
    await exportToFile(undefined as any);
    expect(html2canvas).not.toHaveBeenCalled();
  });

  it('calls html2canvas with element when element is provided', async () => {
    const el = document.createElement('div');
    await exportToFile(el);
    expect(html2canvas).toHaveBeenCalledWith(el, expect.any(Object));
  });

  it('passes ignoreElements to html2canvas options', async () => {
    const el = document.createElement('div');
    const ignore = [document.createElement('span')];
    await exportToFile(el, undefined, ignore);
    const call = html2canvas.mock.calls[0];
    expect(call[1].ignoreElements).toBeDefined();
    expect(typeof call[1].ignoreElements).toBe('function');
  });

  it('creates download link and triggers click when isPdf is false', async () => {
    const el = document.createElement('div');
    const link = document.createElement('a');
    const clickSpy = jest.spyOn(link, 'click');
    const createElementSpy = jest.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      if (tagName.toLowerCase() === 'a') return link;
      return document.createElement.call(document, tagName);
    });

    await exportToFile(el, 'my-report', undefined, false, 'image/png', 'png');

    expect(html2canvas).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    expect(link.download).toBe('my-report.png');
    expect(link.href).toContain('data:image/png');
    createElementSpy.mockRestore();
    clickSpy.mockRestore();
  });

  it('creates PDF and saves when isPdf is true', async () => {
    const el = document.createElement('div');
    await exportToFile(el, 'report', undefined, true);
    expect(JsPDF).toHaveBeenCalledWith({ orientation: 'landscape' });
    const pdfInstance = new JsPDF();
    expect(pdfInstance.setProperties).toHaveBeenCalledWith({ title: 'report' });
    expect(pdfInstance.text).toHaveBeenCalledWith('report', 150, 12);
    expect(pdfInstance.addImage).toHaveBeenCalled();
    expect(pdfInstance.save).toHaveBeenCalledWith('report.pdf');
  });

  it('uses default filename "report" when filename not provided for PDF', async () => {
    const el = document.createElement('div');
    await exportToFile(el, undefined, undefined, true);
    const pdfInstance = new JsPDF();
    expect(pdfInstance.save).toHaveBeenCalledWith('report.pdf');
  });
});
