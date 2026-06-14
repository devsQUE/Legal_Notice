// Initialization and Core Variables

// Initialize document date fields with current execution timestamp
const initDates = () => {
  const todayDateString = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  document.getElementById('doc-current-date').innerText = todayDateString;
  document.getElementById('doc-notice-date').innerText = todayDateString;
};

// Currency Formatting Utility
const formatCurrency = (val) => {
  let num = val.replace(/,/g, '').replace(/[^\d.-]/g, '');
  if (!num) return val;
  return Number(num).toLocaleString('en-IN');
};

// Matrix mapping DOM inputs to real-time rendering targets
const elementMap = [
  { inputId: 'form-customer-name', targetIds: ['doc-cust-name'] },
  { inputId: 'form-customer-mobile', targetIds: ['doc-cust-mobile'] },
  { inputId: 'form-loan-id', targetIds: ['doc-loan-id', 'doc-body-loan'] },
  { inputId: 'form-amount', targetIds: ['doc-amount', 'doc-body-amount'], isCurrency: true },
  { inputId: 'form-due-date', targetIds: ['doc-due-date'] }
];

// Attach input listeners for programmatic reactive scaling
const attachListeners = () => {
  elementMap.forEach(binding => {
    const sourceInput = document.getElementById(binding.inputId);
    if (sourceInput) {
      sourceInput.addEventListener('input', (event) => {
        let finalValue = event.target.value;
        
        if(binding.isCurrency) {
          finalValue = formatCurrency(finalValue);
        }

        binding.targetIds.forEach(targetId => {
          const component = document.getElementById(targetId);
          if (component) component.innerText = finalValue;
        });
      });
    }
  });
};

// Paste functionality
const setupPasteButton = () => {
  const pasteBtn = document.getElementById('btn-paste');

  if (!pasteBtn) return;

  pasteBtn.addEventListener('click', async () => {
    let clipboardText = '';

    try {
      if (navigator.clipboard && window.isSecureContext) {
        clipboardText = await navigator.clipboard.readText();
      } else {
        clipboardText = prompt(
          'Paste Excel row here:',
          ''
        ) || '';
      }

      if (!clipboardText.trim()) return;

      const firstRow = clipboardText.trim().split(/\r?\n/)[0];
      const cols = firstRow.split('\t');

      if (cols.length < 4) {
        alert('Invalid format');
        return;
      }

      const [loanId, customerName, mobile, amount] = cols;

      document.getElementById('form-loan-id').value = loanId.trim();
      document.getElementById('form-customer-name').value = customerName.trim();
      document.getElementById('form-customer-mobile').value = mobile.trim();
      document.getElementById('form-amount').value = amount.trim();

      [
        'form-loan-id',
        'form-customer-name',
        'form-customer-mobile',
        'form-amount'
      ].forEach(id => {
        document.getElementById(id)
          .dispatchEvent(new Event('input', { bubbles: true }));
      });

    } catch (err) {
      console.error(err);

      const text = prompt(
        'Clipboard access blocked.\nPaste Excel row manually:',
        ''
      );

      if (!text) return;

      const cols = text.trim().split('\t');

      if (cols.length < 4) {
        alert('Invalid format');
        return;
      }

      const [loanId, customerName, mobile, amount] = cols;

      document.getElementById('form-loan-id').value = loanId.trim();
      document.getElementById('form-customer-name').value = customerName.trim();
      document.getElementById('form-customer-mobile').value = mobile.trim();
      document.getElementById('form-amount').value = amount.trim();

      [
        'form-loan-id',
        'form-customer-name',
        'form-customer-mobile',
        'form-amount'
      ].forEach(id => {
        document.getElementById(id)
          .dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
  });
};

// --- UPSIDE DRAWER SWIPE GESTURES ---
const setupSwipeDrawer = () => {
  const topDrawer = document.getElementById('top-drawer');
  const swipeHandle = document.getElementById('swipe-handle');
  const headerArea = document.querySelector('.drawer-header');

  let startY = 0;
  let currentY = 0;

  const attachTouchToElement = (element) => {
    element.addEventListener('touchstart', (e) => {
      startY = e.touches[0].clientY;
    }, { passive: true });

    element.addEventListener('touchmove', (e) => {
      currentY = e.touches[0].clientY;
    }, { passive: true });

    element.addEventListener('touchend', () => {
      const deltaY = currentY - startY;
      if (deltaY < -30) {
        topDrawer.classList.add('collapsed'); 
      } else if (deltaY > 30) {
        topDrawer.classList.remove('collapsed'); 
      }
    });
  };

  attachTouchToElement(swipeHandle);
  attachTouchToElement(headerArea);

  swipeHandle.addEventListener('click', () => {
    topDrawer.classList.toggle('collapsed');
  });
};

// --- INTELLIGENT PREVIEW ZOOM ENGINE ---
// Defined globally so the Export function can interact with it
let currentScale = 1.0;
const updateZoomDisplay = () => {
  const zoomWrapper = document.getElementById('zoom-wrapper');
  const docPage = document.getElementById('document-page');
  const zoomLevelText = document.getElementById('zoom-level-text');

  const actualDocHeight = Math.max(1123, docPage.scrollHeight);
  const baseWidth = 950; // The fixed width of your document

  docPage.style.transform = `scale(${currentScale})`;
  zoomWrapper.style.width = `${baseWidth * currentScale}px`;
  zoomWrapper.style.height = `${actualDocHeight * currentScale}px`;
  
  zoomLevelText.innerText = `${Math.round(currentScale * 100)}%`;
};

const setupZoomEngine = () => {
  const btnZoomIn = document.getElementById('btn-zoom-in');
  const btnZoomOut = document.getElementById('btn-zoom-out');

  const zoomStep = 0.1;
  const minZoom = 0.3; 
  const maxZoom = 2.0;

  if(window.innerWidth < 800) {
    currentScale = 0.4;
  }

  setTimeout(updateZoomDisplay, 100);

  btnZoomIn.addEventListener('click', () => {
    if (currentScale < maxZoom) {
      currentScale = Math.round((currentScale + zoomStep) * 10) / 10;
      updateZoomDisplay();
    }
  });

  btnZoomOut.addEventListener('click', () => {
    if (currentScale > minZoom) {
      currentScale = Math.round((currentScale - zoomStep) * 10) / 10;
      updateZoomDisplay();
    }
  });
};

// --- HIGH-QUALITY PNG EXPORT ENGINE ---
window.exportToPNG = async () => {
  const exportBtn = document.getElementById('btn-export');
  const btnText = document.getElementById('export-text');
  const docPage = document.getElementById('document-page');
  const topDrawer = document.getElementById('top-drawer');
  
  // 1. Save the user's current zoom preference to restore later
  const savedScale = currentScale;

  // 2. Trigger UI Loading State (Pulse animation)
  exportBtn.classList.add('loading');
  btnText.innerText = 'Generating...';

  try {
    // 3. Temporarily force zoom to exactly 100% so the canvas captures high-res A4 scale
    currentScale = 1.0;
    updateZoomDisplay();
    
    // Smooth auto-collapse of the top drawer so it doesn't cover the document
    topDrawer.classList.add('collapsed');

    // Give the DOM a millisecond to recalculate layout after scaling
    await new Promise(resolve => setTimeout(resolve, 150));

    // 4. Capture the DOM using HTML2Canvas (Retina scale 2 is used for extra crisp text)
    const canvas = await html2canvas(docPage, {
      scale: 2, 
      useCORS: true, // Crucial for loading the external signature.png
      logging: false,
      backgroundColor: '#ffffff'
    });

    // 5. Convert to an image file and trigger the download
    const imgData = canvas.toDataURL('image/png');
    const downloadLink = document.createElement('a');
    downloadLink.download = `Legal_Notice_${Date.now()}.png`;
    downloadLink.href = imgData;
    downloadLink.click();

  } catch (error) {
    console.error("Error generating PNG: ", error);
    alert("Failed to generate PNG. Please check console for errors.");
  } finally {
    // 6. Return the UI to exactly how the user left it
    currentScale = savedScale;
    updateZoomDisplay();
    exportBtn.classList.remove('loading');
    btnText.innerText = 'Export LN';
  }
};

// App Initialization
document.addEventListener('DOMContentLoaded', () => {
  initDates();
  attachListeners();
  setupPasteButton();
  setupSwipeDrawer();
  setupZoomEngine();
});