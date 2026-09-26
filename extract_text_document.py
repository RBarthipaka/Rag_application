from pypdf import PdfReader


def read_pdf(file_path: str) -> str:
    """
    Extract all text from a PDF and return it as a single string.
    """

    reader = PdfReader(file_path)

    text = []

    for page in reader.pages:
        page_text = page.extract_text()

        if page_text:
            text.append(page_text)

    return "\n".join(text)