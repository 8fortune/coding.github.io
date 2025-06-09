import tkinter as tk
from tkinter import ttk, filedialog # Import filedialog
from scraper import scrape_website
from excel_writer import write_to_excel # Import the excel writing function

class WebScraperApp:
    def __init__(self, master):
        self.master = master
        master.title("Web Scraper")

        # URL Entry
        self.url_label = ttk.Label(master, text="Enter URL:")
        self.url_label.grid(row=0, column=0, padx=5, pady=5, sticky="w")
        self.url_entry = ttk.Entry(master, width=50)
        self.url_entry.grid(row=0, column=1, padx=5, pady=5, columnspan=2, sticky="ew")

        # Collect Button
        self.collect_button = ttk.Button(master, text="Collect", command=self.collect_data)
        self.collect_button.grid(row=1, column=0, padx=5, pady=5, sticky="ew")

        # Save Button
        self.save_button = ttk.Button(master, text="Save to Excel", command=self.save_data)
        self.save_button.grid(row=1, column=1, padx=5, pady=5, sticky="ew")

        # Status Label
        self.status_label = ttk.Label(master, text="Status: Idle")
        self.status_label.grid(row=2, column=0, columnspan=3, padx=5, pady=5, sticky="w")

        self.scraped_data = [] # To store the scraped headings

        # Configure grid column weights to make the entry widget expandable
        master.grid_columnconfigure(1, weight=1)

    def collect_data(self):
        url = self.url_entry.get()
        if not url:
            self.status_label.config(text="Status: Please enter a URL.")
            return

        self.status_label.config(text=f"Status: Collecting data from {url}...")
        self.master.update_idletasks() # Update GUI to show message immediately

        # In a real app, consider running scraping in a separate thread
        # to avoid freezing the GUI. For simplicity, we'll do it directly here.

        # Clear previous data
        self.scraped_data = []

        try:
            # scrape_website now returns (data, message)
            data, message = scrape_website(url)
            self.scraped_data = data
            self.status_label.config(text=f"Status: {message}") # Display message from scraper
        except Exception as e:
            # This catch block is for unexpected errors *calling* scrape_website,
            # not for errors *within* scrape_website (which are handled by its return message).
            self.status_label.config(text=f"Status: Unexpected application error during scraping - {e}")
            self.scraped_data = []


    def save_data(self):
        if not self.scraped_data:
            self.status_label.config(text="Status: No data to save. Collect data first.")
            return

        filepath = filedialog.asksaveasfilename(
            defaultextension=".xlsx",
            filetypes=[("Excel files", "*.xlsx"), ("All files", "*.*")],
            title="Save Scraped Data"
        )

        if not filepath:
            self.status_label.config(text="Status: Save operation cancelled by user.")
            return

        self.status_label.config(text=f"Status: Saving data to {filepath}...")
        self.master.update_idletasks()

        try:
            success, message = write_to_excel(self.scraped_data, filepath)
            # The message from write_to_excel is already suitable for the status label
            self.status_label.config(text=f"Status: {message}")
        except Exception as e:
            # This catch block is for unexpected errors *calling* write_to_excel
            self.status_label.config(text=f"Status: Unexpected application error during save - {e}")

if __name__ == "__main__":
    root = tk.Tk()
    app = WebScraperApp(root)
    root.mainloop()
