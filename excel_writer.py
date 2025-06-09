import openpyxl
from openpyxl.utils.exceptions import IllegalCharacterError

def write_to_excel(data_list, filepath):
    """
    Writes a list of data to a new Excel file. Each item in the list
    will be written to a new row in the first column.

    Args:
        data_list (list): A list of strings to write to Excel.
        filepath (str): The path (including filename) to save the Excel file.

    Returns:
        bool: True if writing was successful, False otherwise.
        str: A message indicating success or failure.
    """
    if not filepath.endswith(".xlsx"):
        return False, "Filepath must end with .xlsx"

    workbook = openpyxl.Workbook()
    sheet = workbook.active
    sheet.title = "Scraped Data"

    # Write headers
    sheet["A1"] = "Text"  # Changed from "Paragraph" to "Text"
    sheet["B1"] = "Image URL"

    # Write data
    for i, item_tuple in enumerate(data_list, start=2):  # Start from row 2
        paragraph_text, image_url = item_tuple

        # Write Paragraph
        try:
            sheet[f"A{i}"] = paragraph_text if paragraph_text is not None else ""
        except IllegalCharacterError:
            cleaned_text = "".join(c if ord(c) < 128 else '?' for c in str(paragraph_text) if paragraph_text)
            try:
                sheet[f"A{i}"] = cleaned_text
            except Exception as cell_e:
                print(f"Could not write paragraph to cell A{i} due to: {cell_e}. Item: {str(paragraph_text)[:50]}...")
                sheet[f"A{i}"] = "Error writing this item"

        # Write Image URL
        try:
            sheet[f"B{i}"] = image_url if image_url is not None else ""
        except IllegalCharacterError: # Less likely for URLs, but good practice
            cleaned_url = "".join(c if ord(c) < 128 else '?' for c in str(image_url) if image_url)
            try:
                sheet[f"B{i}"] = cleaned_url
            except Exception as cell_e:
                print(f"Could not write image URL to cell B{i} due to: {cell_e}. Item: {str(image_url)[:50]}...")
                sheet[f"B{i}"] = "Error writing this item"

    try:
        workbook.save(filepath)
        return True, f"Data successfully saved to {filepath}"
    except Exception as e:
        return False, f"Failed to save Excel file: {e}"

if __name__ == '__main__':
    # Example Usage
    sample_data_tuples = [
        ("This is the first text block (paragraph).", "http://example.com/image1.jpg"),
        ("Another text block, with some special chars: \x0b\x0c", "http://example.com/image2.png"),
        ("Text block with no image.", None),
        (None, "http://example.com/image3.gif"), # Image with no corresponding text
        ("Final text block.", "http://example.com/image4.jpeg")
    ]
    file_path_success = "sample_output_tuples.xlsx"
    file_path_fail = "sample_output_tuples.txt" # Invalid extension

    # Test success case
    success, message = write_to_excel(sample_data_tuples, file_path_success)
    print(f"Test 1: Success: {success}, Message: {message}")
    if success:
        # Verify by reading (optional, for testing)
        wb_read = openpyxl.load_workbook(file_path_success)
        sh_read = wb_read.active
        print(f"  Headers: {sh_read['A1'].value}, {sh_read['B1'].value}")
        for r_idx in range(2, sh_read.max_row + 1):
            print(f"  Row {r_idx}: Col A: '{sh_read[f'A{r_idx}'].value}', Col B: '{sh_read[f'B{r_idx}'].value}'")

    # Test failure case (invalid extension)
    success, message = write_to_excel(sample_data_tuples, file_path_fail)
    print(f"Test 2: Success: {success}, Message: {message}")

    # Test with empty data
    success, message = write_to_excel([], "empty_output_tuples.xlsx")
    print(f"Test 3: Success: {success}, Message: {message}")
