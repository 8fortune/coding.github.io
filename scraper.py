import requests
from bs4 import BeautifulSoup

def scrape_website(url):
    """
    Fetches the HTML content of a URL and extracts paragraph texts and image URLs.
    It pairs paragraphs with images sequentially. If counts differ, pairing stops
    at the length of the shorter list.

    Args:
        url (str): The URL to scrape.

    Returns:
        tuple: (list_of_items, message_string)
               list_of_items is a list of tuples (paragraph_text, image_url).
               It's empty if no data is found or an error occurs.
               message_string indicates success or describes an error.
    """
    if not url.startswith(('http://', 'https://')):
        return [], "Error: Invalid URL. Please include http:// or https://"

    try:
        response = requests.get(url, timeout=10)
        response.raise_for_status()  # Raise an exception for HTTP errors

        content_type = response.headers.get("Content-Type", "")
        if "text/html" not in content_type:
            return [], f"Error: Content type is '{content_type}', not HTML."

        soup = BeautifulSoup(response.content, 'html.parser')

        paragraphs = [p.get_text(strip=True) for p in soup.find_all('p')]
        images = [img.get('src') for img in soup.find_all('img') if img.get('src')]

        if not paragraphs and not images:
            return [], "No paragraphs or images found on the page."

        scraped_data = []
        # Pair paragraphs with images; length is determined by the shorter list
        num_pairs = min(len(paragraphs), len(images))

        for i in range(num_pairs):
            scraped_data.append((paragraphs[i], images[i]))

        if len(paragraphs) > num_pairs:
            for i in range(num_pairs, len(paragraphs)):
                scraped_data.append((paragraphs[i], None))
        elif len(images) > num_pairs:
            for i in range(num_pairs, len(images)):
                scraped_data.append((None, images[i]))

        if not images and paragraphs:
             scraped_data = [(p, None) for p in paragraphs]
        elif not paragraphs and images:
             scraped_data = [(None, img_src) for img_src in images]

        if not scraped_data: # Should be redundant given earlier check, but as a safeguard
            return [], "No parsable paragraph/image data found."

        return scraped_data, f"Successfully collected {len(scraped_data)} items."
    except requests.exceptions.HTTPError as e:
        return [], f"Error: HTTP {e.response.status_code} for URL: {url}. {e}"
    except requests.exceptions.SSLError as e:
        return [], f"Error: SSL certificate issue for URL: {url}. {e}"
    except requests.exceptions.ConnectionError as e:
        return [], f"Error: Could not connect to URL: {url}. {e}"
    except requests.exceptions.Timeout as e:
        return [], f"Error: Request timed out for URL: {url}. {e}"
    except requests.exceptions.RequestException as e:
        return [], f"Error: Could not fetch URL: {url}. {e}"
    except Exception as e:
        # General catch-all for other unexpected errors during scraping
        return [], f"An unexpected error occurred during scraping: {e}"

if __name__ == '__main__':
    test_urls = [
        "https://www.iana.org/domains/reserved",
        "http://info.cern.ch/hypertext/WWW/TheProject.html",
        "https://www.example.com/nonexistentpage", # HTTP error
        "http://nonexistentdomain12345.com", # Connection error
        "https://www.google.com/images/branding/googlelogo/1x/googlelogo_color_272x92dp.png" # Non-HTML
    ]
    for t_url in test_urls:
        print(f"\nScraping paragraphs and images from: {t_url}")
        data, message = scrape_website(t_url)
        print(message)
        if data:
            print(f"Found {len(data)} items:")
            for idx, item in enumerate(data):
                print(f"- Item {idx+1}: P: '{str(item[0])[:50]}...', Img: '{str(item[1])[:50]}...'")
