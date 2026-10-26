/* =========================================================
   INITIALIZATION AND CORE VARIABLES
========================================================= */

// Format a date input (YYYY-MM-DD) as DD/MM/YYYY.
// Split the string directly to avoid timezone conversion issues.
const formatDateDisplay = (value) => {
  if (!value) return "--/--/----";

  const parts = value.split("-");

  if (parts.length !== 3) return "--/--/----";

  const [year, month, day] = parts;

  if (!year || !month || !day) return "--/--/----";

  return `${day}/${month}/${year}`;
};

// Initialize document dates
const initDates = () => {
  const todayDateString = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  ["doc-current-date", "doc-notice-date"].forEach((id) => {
    const element = document.getElementById(id);
    if (element) element.innerText = todayDateString;
  });

  // Initialize due date preview
  const dueDateInput = document.getElementById("form-due-date");
  const dueDatePreview = document.getElementById("doc-due-date");

  if (dueDatePreview) {
    dueDatePreview.innerText = formatDateDisplay(
      dueDateInput ? dueDateInput.value : "",
    );
  }
};

/* =========================================================
   CURRENCY FORMATTING
========================================================= */

const formatCurrency = (val) => {
  const num = String(val)
    .replace(/,/g, "")
    .replace(/[^\d.-]/g, "");

  if (!num || num === "-" || num === ".") return val;

  const parsed = Number(num);

  if (!Number.isFinite(parsed)) return val;

  return parsed.toLocaleString("en-IN");
};

/* =========================================================
   INPUT TO DOCUMENT PREVIEW MAPPING
   Mobile number removed.
========================================================= */

const elementMap = [
  {
    inputId: "form-customer-name",
    targetIds: ["doc-cust-name"],
  },
  {
    inputId: "form-loan-id",
    targetIds: ["doc-loan-id", "doc-body-loan"],
  },
  {
    inputId: "form-amount",
    targetIds: ["doc-amount", "doc-body-amount"],
    isCurrency: true,
  },
  {
    inputId: "form-due-date",
    targetIds: ["doc-due-date"],
    isDate: true,
  },
];

/* =========================================================
   ATTACH INPUT LISTENERS
========================================================= */

const attachListeners = () => {
  elementMap.forEach((binding) => {
    const sourceInput = document.getElementById(binding.inputId);

    if (!sourceInput) return;

    const updatePreview = () => {
      let finalValue = sourceInput.value;

      if (binding.isCurrency) {
        finalValue = formatCurrency(finalValue);
      }

      if (binding.isDate) {
        finalValue = formatDateDisplay(finalValue);
      }

      binding.targetIds.forEach((targetId) => {
        const component = document.getElementById(targetId);

        if (component) {
          component.innerText = finalValue;
        }
      });
    };

    sourceInput.addEventListener("input", updatePreview);
    sourceInput.addEventListener("change", updatePreview);

    // Set the preview correctly on initialization.
    updatePreview();
  });
};

/* =========================================================
   EXCEL ROW PASTE
   Supported formats:
   3 columns: Loan ID | Customer Name | Amount
   4+ columns: Loan ID | Customer Name | Mobile | Amount
   Mobile number is ignored.
========================================================= */

const setupPasteButton = () => {
  const pasteBtn = document.getElementById("btn-paste");

  if (!pasteBtn) return;

  // Populate form fields and update previews.
  const populateForm = (loanId, customerName, amount) => {
    const fields = [
      ["form-loan-id", loanId],
      ["form-customer-name", customerName],
      ["form-amount", amount],
    ];

    fields.forEach(([id, value]) => {
      const input = document.getElementById(id);

      if (input) {
        input.value = String(value ?? "").trim();
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
  };

  // Parse both the new three-column format and the
  // previous four-column format.
  const parseExcelRow = (text) => {
    const firstRow = text.trim().split(/\r?\n/)[0];
    const cols = firstRow.split("\t");

    if (cols.length < 3) {
      alert(
        "Invalid format.\n\n" + "Expected: Loan ID, Customer Name, Amount.",
      );
      return;
    }

    let loanId;
    let customerName;
    let amount;

    if (cols.length === 3) {
      [loanId, customerName, amount] = cols;
    } else {
      // Backward compatibility with the old layout:
      // Loan ID | Customer Name | Mobile | Amount
      loanId = cols[0];
      customerName = cols[1];
      amount = cols[3];
    }

    if (!loanId?.trim() || !customerName?.trim() || !amount?.trim()) {
      alert("Missing loan ID, customer name, or amount.");
      return;
    }

    populateForm(loanId, customerName, amount);
  };

  pasteBtn.addEventListener("click", async () => {
    try {
      let clipboardText = "";

      if (navigator.clipboard && window.isSecureContext) {
        clipboardText = await navigator.clipboard.readText();
      } else {
        clipboardText = prompt("Paste Excel row here:", "") || "";
      }

      if (!clipboardText.trim()) return;

      parseExcelRow(clipboardText);
    } catch (error) {
      console.error("Clipboard access error:", error);

      const text = prompt(
        "Clipboard access blocked.\nPaste Excel row manually:",
        "",
      );

      if (text && text.trim()) {
        parseExcelRow(text);
      }
    }
  });
};

/* =========================================================
   TOP DRAWER SWIPE GESTURES
========================================================= */

const setupSwipeDrawer = () => {
  const topDrawer = document.getElementById("top-drawer");
  const swipeHandle = document.getElementById("swipe-handle");
  const headerArea = document.querySelector(".drawer-header");

  if (!topDrawer || !swipeHandle) return;

  let startY = 0;
  let currentY = 0;

  const attachTouchToElement = (element) => {
    if (!element) return;

    element.addEventListener(
      "touchstart",
      (e) => {
        startY = e.touches[0].clientY;
        currentY = startY;
      },
      { passive: true },
    );

    element.addEventListener(
      "touchmove",
      (e) => {
        currentY = e.touches[0].clientY;
      },
      { passive: true },
    );

    element.addEventListener("touchend", () => {
      const deltaY = currentY - startY;

      if (deltaY < -30) {
        topDrawer.classList.add("collapsed");
      } else if (deltaY > 30) {
        topDrawer.classList.remove("collapsed");
      }
    });
  };

  attachTouchToElement(swipeHandle);
  attachTouchToElement(headerArea);

  swipeHandle.addEventListener("click", () => {
    topDrawer.classList.toggle("collapsed");
  });
};

/* =========================================================
   DOCUMENT PREVIEW ZOOM ENGINE
========================================================= */

let currentScale = 1.0;

const updateZoomDisplay = () => {
  const zoomWrapper = document.getElementById("zoom-wrapper");
  const docPage = document.getElementById("document-page");
  const zoomLevelText = document.getElementById("zoom-level-text");

  if (!zoomWrapper || !docPage || !zoomLevelText) return;

  const actualDocHeight = Math.max(1123, docPage.scrollHeight);
  const baseWidth = 950;

  docPage.style.transform = `scale(${currentScale})`;
  zoomWrapper.style.width = `${baseWidth * currentScale}px`;
  zoomWrapper.style.height = `${actualDocHeight * currentScale}px`;

  zoomLevelText.innerText = `${Math.round(currentScale * 100)}%`;
};

const setupZoomEngine = () => {
  const btnZoomIn = document.getElementById("btn-zoom-in");
  const btnZoomOut = document.getElementById("btn-zoom-out");

  const zoomStep = 0.1;
  const minZoom = 0.3;
  const maxZoom = 2.0;

  if (window.innerWidth < 800) {
    currentScale = 0.4;
  }

  setTimeout(updateZoomDisplay, 100);

  if (btnZoomIn) {
    btnZoomIn.addEventListener("click", () => {
      if (currentScale < maxZoom) {
        currentScale = Math.min(
          maxZoom,
          Math.round((currentScale + zoomStep) * 10) / 10,
        );

        updateZoomDisplay();
      }
    });
  }

  if (btnZoomOut) {
    btnZoomOut.addEventListener("click", () => {
      if (currentScale > minZoom) {
        currentScale = Math.max(
          minZoom,
          Math.round((currentScale - zoomStep) * 10) / 10,
        );

        updateZoomDisplay();
      }
    });
  }
};

/* =========================================================
   HIGH-QUALITY PNG EXPORT ENGINE
========================================================= */


window.exportToPDF = async () => {
  const exportBtn = document.getElementById('btn-export');
  const btnText = document.getElementById('export-text');
  const docPage = document.getElementById('document-page');
  const topDrawer = document.getElementById('top-drawer');

  if (!docPage || typeof html2canvas !== 'function') {
    alert('Cannot export: HTML2Canvas is unavailable.');
    return;
  }

  if (!window.jspdf?.jsPDF) {
    alert('PDF library is unavailable. Check the jsPDF script.');
    return;
  }

  const savedScale = currentScale;
  const drawerWasCollapsed =
    topDrawer?.classList.contains('collapsed');

  if (exportBtn) exportBtn.classList.add('loading');
  if (btnText) btnText.innerText = 'Generating PDF...';

  try {
    currentScale = 1;
    updateZoomDisplay();

    if (topDrawer) topDrawer.classList.add('collapsed');

    // Allow the layout to settle before capturing.
    await new Promise(resolve => setTimeout(resolve, 200));

    const canvas = await html2canvas(docPage, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      scrollX: 0,
      scrollY: 0
    });

    const { jsPDF } = window.jspdf;

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    // A4 dimensions in millimetres.
    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 8;

    const availableWidth = pageWidth - margin * 2;
    const availableHeight = pageHeight - margin * 2;

    // Calculate dimensions that preserve the image proportions.
    const fitScale = Math.min(
      availableWidth / canvas.width,
      availableHeight / canvas.height
    );

    const imageWidth = canvas.width * fitScale;
    const imageHeight = canvas.height * fitScale;

    // Center the complete notice on the page.
    const x = (pageWidth - imageWidth) / 2;
    const y = (pageHeight - imageHeight) / 2;

    pdf.addImage(
      canvas.toDataURL('image/png'),
      'PNG',
      x,
      y,
      imageWidth,
      imageHeight
    );

    // No additional pages are added.
    pdf.save(`Legal_Notice_${Date.now()}.pdf`);

  } catch (error) {
    console.error('PDF export error:', error);
    alert('Failed to generate PDF. Please check the console.');
  } finally {
    currentScale = savedScale;
    updateZoomDisplay();

    // Restore the drawer's previous state.
    if (topDrawer && !drawerWasCollapsed) {
      topDrawer.classList.remove('collapsed');
    }

    if (exportBtn) exportBtn.classList.remove('loading');
    if (btnText) btnText.innerText = 'Export PDF';
  }
};



/* =========================================================
   APP INITIALIZATION
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  initDates();
  attachListeners();
  setupPasteButton();
  setupSwipeDrawer();
  setupZoomEngine();
});
