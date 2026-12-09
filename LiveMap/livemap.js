(() => {

////////////////////////////////////////////////////////////
///                                                      ///
///  LIVEMAP SCRIPT FOR FM-DX-WEBSERVER (V1.1)           ///
///                                                      ///
///  by nuscarrick            last update: 17.08.2026    ///
///                                                      ///

///  https://github.com/nuscarrick/LiveMap               ///
///                                                      ///
////////////////////////////////////////////////////////////

///  This plugin only works from web server version 1.3.5 !!!

let ConsoleDebug = false; 			// Activate/Deactivate console output
const PSTRotatorFunctions = false; 	// If you use the PSTRotator plugin, you can activate the control here (default = false)
const updateInfo = true; 			// Enable or disable version check

////////////////////////////////////////////////////////////

    // Custom console log function
    function debugLog(...messages) {
      if (ConsoleDebug) {
        console.log(...messages);
      }
    }

    // Define iframe size and position variables
    // Smallest panel the header, radius bar and station list are laid out for.
    const MIN_PANEL_WIDTH = 310;
    const MIN_PANEL_HEIGHT = 250;
    let iframeWidth = Math.max(parseInt(localStorage.getItem('iframeWidth')) || 600, MIN_PANEL_WIDTH);
    let iframeHeight = Math.max(parseInt(localStorage.getItem('iframeHeight')) || 650, MIN_PANEL_HEIGHT);
    let iframeLeft = parseInt(localStorage.getItem('iframeLeft')) || 10;
    let iframeTop = parseInt(localStorage.getItem('iframeTop')) || 10;

    const plugin_version = '1.1';

    let lastPicode = null;
    let lastFreq = null;
    let lastStationId = null;
    let lastRadius = null;

    let websocket;
    let iframeContainer = null;
    let LiveMapActive = false;
    let picode, freq, itu, city, station, pol, distance, ps, stationid, radius, azimuth, LAT, LON;
    let stationListContainer;
    let foundPI;
    let foundID;
    let Latitude;
    let Longitude;
    let ws;
    let isTuneAuthenticated;
    let ipAddress;

    const plugin_path = 'https://raw.githubusercontent.com/nuscarrick/RadioDataCenter-LiveMap/';
    const plugin_JSfile = 'main/LiveMap/livemap.js'
    const plugin_name = 'Livemap';
    const PluginUpdateKey = `${plugin_name}_lastUpdateNotification`; // Unique key for localStorage
	
    const currentURL = new URL(window.location.href);
    const WebserverURL = currentURL.hostname;
    const WebserverPath = currentURL.pathname.replace(/setup/g, '');
	  let WebserverPORT = currentURL.port || (currentURL.protocol === 'https:' ? '443' : '80'); // Default ports if not specified
	
    const protocol = currentURL.protocol === 'https:' ? 'wss:' : 'ws:'; // Determine WebSocket protocol
    const WebsocketPORT = WebserverPORT; // Use the same port as HTTP/HTTPS
    const WEBSOCKET_URL = `${protocol}//${WebserverURL}:${WebsocketPORT}${WebserverPath}data_plugins`; // WebSocket URL with /data_plugins
	
    // Add custom CSS styles
    const style = document.createElement('style');
    style.innerHTML = `
/* LM-013: Bluish Professional Theme - CSS Variables */
:root {
    --livemap-bg-primary: #2c3e50;      /* Dark bluish background */
    --livemap-bg-secondary: #34495e;    /* Lighter bluish */
    --livemap-bg-tertiary: #1a252f;     /* Darkest bluish */
    --livemap-accent: #3498db;          /* Bright blue accent */
    --livemap-list-toggle: #e74c3c;     /* Red: bottom-left button that shows/hides the station list */
    --livemap-list-toggle-hover: #c0392b;
    --livemap-text: #ecf0f1;            /* Light text */
    --livemap-text-muted: #95a5a6;      /* Muted text */
    --livemap-border: #1a252f;          /* Dark border */
    --livemap-hover: #2980b9;           /* Hover state */
    --livemap-radius-label: #3498db;    /* Blue label text for radius selector bar */
}


.tooltip1 {
    display: inline-block;
    cursor: pointer;
}

.tooltip1::after {
  content: attr(data-tooltip);
  position: absolute;
  bottom: 100%;
  transform: translateX(-100%);
  background-color: var(--livemap-bg-secondary);
  color: var(--livemap-text);
  padding: 5px 25px;
  border-radius: 15px;
  white-space: nowrap;
  font-size: 14px;
  opacity: 0;
  z-index: 9999;
  pointer-events: none;
  transition: opacity 0.3s;
}

.tooltip1:hover::after {
  opacity: 1;
}

.tooltip2 {
    display: inline-block;
    cursor: pointer;
}

/* The two corner buttons over the map (station list, resize): big enough to see and hit,
   with an icon so they read as buttons. */
.livemap-corner-button {
    position: absolute !important;
    bottom: 8px;
    width: 28px;
    height: 28px;
    display: flex !important;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    color: #fff;
    font-size: 14px;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
    z-index: 1000;
    transition: background-color 0.3s ease, transform 0.15s ease;
}
.livemap-corner-button:hover {
    transform: scale(1.08);
}
/* The resize button sits at the right edge: end its tooltip at the button, so a narrow panel
   (overflow: hidden) does not cut it off on the left. */
.livemap-corner-button.tooltip1::after {
    right: 0;
    bottom: calc(100% + 6px);
    transform: none;
}
/* The list button sits at the panel's left edge: start its tooltip at the button instead of
   shifting it left, where the panel (overflow: hidden) cut it off. */
.livemap-corner-button.tooltip2::after {
    left: 0;
    bottom: calc(100% + 6px);
    transform: none;
}

.tooltip2::after {
  content: attr(data-tooltip);
  position: absolute;
  bottom: 100%;
  transform: translateX(10%);
  background-color: var(--livemap-bg-secondary);
  color: var(--livemap-text);
  padding: 5px 25px;
  border-radius: 15px;
  white-space: nowrap;
  font-size: 14px;
  opacity: 0;
  z-index: 9999;
  pointer-events: none;
  transition: opacity 0.3s;
}

.tooltip2:hover::after {
  opacity: 1;
}

body {
    margin: 0;
}

#wrapper {
    position: relative;
}

    .fade-out {
        animation: fadeOut 0.5s forwards;
    }

    @keyframes fadeOut {
        from {
            opacity: 1;
        }
        to {
            opacity: 0;
        }
    }
    
    .fade-in {
        animation: fadeInAnimation 1.0s forwards;
    }

    @keyframes fadeInAnimation {
        0% {
            opacity: 0;
        }
        100% {
            opacity: 1;
        }
    }

    #movableDiv {
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        /* Lets the radius bar react to the panel's own width (it is resizable). */
        container-type: inline-size;
        container-name: livemap;
        /* LM-FIX: Match the table/list view's rounded-corner radius (15px) on the
           top corners of the card. #movableDiv is the outermost card element and
           uses overflow:hidden to clip all children (header, radius bar, map
           area) to these rounded corners - this is the single source of
           rounding, matching the approach used in the original plugin
           (livemap_original.js) where the parent alone defines the radius. */
        border-radius: 15px 15px 0 0;
        position: fixed;
        cursor: move;
        overflow: hidden;
        width: ${iframeWidth}px;
        height: ${iframeHeight}px;
        left: ${iframeLeft}px;
        top: ${iframeTop}px;
        background-color: var(--livemap-bg-primary);
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
    }

    .livemap-header {
        display: flex;
        align-items: center;
        position: relative;
        flex: 0 0 auto;
        box-sizing: border-box;
        /* LM-FIX: No longer rounds its own corners - #movableDiv's overflow:hidden
           + border-radius (above) already clips the header's top corners to
           match, so setting a radius here too would be redundant and risks
           double-rounding/visual seams. */
        border-radius: 0;
    }

    .livemap-maparea {
        /* LM-FIX (Part 1): Reproduces the original plugin's exact box-model
           technique (livemap_original.js: iframe as a plain flex child with
           flex-grow:1, width:100%, position:relative - NOT absolutely
           positioned with inset:0). That original approach is padding-free
           because a flex child's percentage/flex-grow sizing is resolved
           directly against the flex container's content box - there is no
           separate "containing block" percentage-height calculation like an
           absolutely positioned element requires, which is what was causing
           the persistent sliver of padding here. This wrapper is now itself
           a flex container (row: only child is the iframe) so the iframe
           can be a normal flex-grow:1 child, matching the original 1:1. */
        flex: 1 1 auto;
        display: flex;
        box-sizing: border-box;
        overflow: hidden;
        min-height: 0;
        min-width: 0;
    }




    #radiusBar {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        box-sizing: border-box;
        border-radius: 0;
        position: static;
        flex: 0 0 auto;
        overflow: hidden;
        background-color: var(--livemap-bg-secondary);
        color: var(--livemap-text);
        padding: 10px clamp(10px, 3%, 20px);
        /* One line at any panel width: the gap shrinks with the panel (a % gap follows the
           bar's width) from 32px down to 8px. */
        flex-wrap: nowrap;
        gap: clamp(8px, 4%, 32px);
        z-index: 1000;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
    }


    #radiusBar .radius-option {
        display: flex;
        align-items: center;
        flex: 0 0 auto;
        white-space: nowrap;
        gap: 6px;
        cursor: pointer;
        user-select: none;
    }

    #radiusBar .radius-option input[type="radio"] {
        cursor: pointer;
        accent-color: var(--livemap-radius-label);
        margin: 0;
        width: 14px;
        height: 14px;
    }

    #radiusBar .radius-option label {
        color: var(--livemap-radius-label);
        font-weight: 700;
        font-size: 13px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        cursor: pointer;
    }

    /* Station list in a narrow panel: drop the location first, then the distance, and tighten
       the padding, so the list fits down to the panel's minimum width (310px). The cells set
       their sizes inline, hence !important. */
    @container livemaplist (max-width: 500px) {
        .lm-col-city { display: none !important; }
    }
    @container livemaplist (max-width: 380px) {
        .lm-col-dist { display: none !important; }
        .lm-col-freq, .lm-col-pi { padding-right: 10px !important; width: auto !important; }
        .lm-col-station { width: auto !important; max-width: none !important; }
    }

    /* Narrow panel: smaller labels and tighter spacing keep all five options on one line
       down to about 310px. */
    @container livemap (max-width: 460px) {
        #radiusBar .radius-option {
            gap: 4px;
        }
        #radiusBar .radius-option label {
            font-size: 11px;
            letter-spacing: 0;
        }
        #radiusBar .radius-option input[type="radio"] {
            width: 12px;
            height: 12px;
        }
    }
    @container livemap (max-width: 380px) {
        #radiusBar .lm-radius-unit { display: none; }
    }


    #movableDiv iframe {
        /* LM-FIX (Part 1): flex-grow child of .livemap-maparea (a flex row
           container), matching the original's #movableDiv iframe rule
           (flex-grow:1; width:100%; position:relative) 1:1 instead of the
           previous position:absolute + inset:0 + width/height:100% pattern. */
        display: block;
        box-sizing: border-box;
        position: relative;
        flex-grow: 1;
        width: 100%;
        height: 100%;
        border: none;
        border-radius: 0;
        margin: 0;
        padding: 0;
    }



 .icon-hover-effect {
  color: var(--livemap-text-muted);
  cursor: pointer;
  transition: color 0.3s ease;
 }

 .icon-hover-effect:hover {
  color: var(--livemap-accent);
  text-decoration: none;
 }
 
    `;
    document.head.appendChild(style);

    // --- Audio Stream Functions removed (feature no longer used) ---

	// Function to check if the notification was shown today
  function shouldShowNotification() {
    const lastNotificationDate = localStorage.getItem(PluginUpdateKey);
    const today = new Date().toISOString().split('T')[0]; // Get current date in YYYY-MM-DD format

    if (lastNotificationDate === today) {
      return false; // Notification already shown today
    }
    // Update the date in localStorage to today
    localStorage.setItem(PluginUpdateKey, today);
    return true;
  }

  // Function to check plugin version
  function checkplugin_version() {
    // Fetch and evaluate the plugin script
    fetch(`${plugin_path}${plugin_JSfile}`)
      .then(response => response.text())
      .then(script => {
        // Search for plugin_version in the external script
        const plugin_versionMatch = script.match(/const plugin_version = '([\d.]+[a-z]*)?';/);
        if (!plugin_versionMatch) {
          console.error(`${plugin_name}: Plugin version could not be found`);
          return;
        }

        const externalplugin_version = plugin_versionMatch[1];

        // Function to compare versions
		function compareVersions(local, remote) {
			const parseVersion = (version) =>
				version.split(/(\d+|[a-z]+)/i).filter(Boolean).map((part) => (isNaN(part) ? part : parseInt(part, 10)));

			const localParts = parseVersion(local);
			const remoteParts = parseVersion(remote);

			for (let i = 0; i < Math.max(localParts.length, remoteParts.length); i++) {
				const localPart = localParts[i] || 0; // Default to 0 if part is missing
				const remotePart = remoteParts[i] || 0;

				if (typeof localPart === 'number' && typeof remotePart === 'number') {
					if (localPart > remotePart) return 1;
					if (localPart < remotePart) return -1;
				} else if (typeof localPart === 'string' && typeof remotePart === 'string') {
					// Lexicographical comparison for strings
					if (localPart > remotePart) return 1;
					if (localPart < remotePart) return -1;
				} else {
					// Numeric parts are "less than" string parts (e.g., `3.5` < `3.5a`)
					return typeof localPart === 'number' ? -1 : 1;
				}
			}

			return 0; // Versions are equal
		}


        // Check version and show notification if needed
        const comparisonResult = compareVersions(plugin_version, externalplugin_version);
        if (comparisonResult === 1) {
          // Local version is newer than the external version
          console.log(`${plugin_name}: The local version is newer than the plugin version.`);
        } else if (comparisonResult === -1) {
          // External version is newer and notification should be shown
          if (shouldShowNotification()) {
            console.log(`${plugin_name}: Plugin update available: ${plugin_version} -> ${externalplugin_version}`);
			sendToast(t('toast.warningImportant'), `${plugin_name}`, `${t('plugin.updateAvailable')}:<br>${plugin_version} -> ${externalplugin_version}`, false, false);
          }
        } else {
          // Versions are the same
          console.log(`${plugin_name}: The local version matches the plugin version.`);
        }
      })
      .catch(error => {
        console.error(`${plugin_name}: Error fetching the plugin script:`, error);
      });
	}

    // Function to fetch the client's IP address
    async function fetchIpAddress() {
        try {
            const response = await fetch('https://api.ipify.org?format=json');
            const data = await response.json();
            return data.ip;
        } catch (error) {
            console.error('Failed to fetch IP address:', error);
            return 'unknown'; // Fallback value
        }
    }
	
function addDragFunctionalityToWrapper() {
    const wrapper = document.getElementById('wrapper');
    const liveMapButton = document.getElementById('LIVEMAP-on-off');
    const panel = document.querySelector('.panel-100-real');
    const dashboardPanelDescription = document.getElementById('dashboard-panel-description');

    if (!wrapper || !liveMapButton || !panel || !dashboardPanelDescription) {
        // console.error('Wrapper, LiveMapButton, Panel or dashboard-panel-description not found.');
        return;
    }

    // Ensure elements are positioned correctly
    if (!wrapper.style.position) wrapper.style.position = 'relative';
    if (!panel.style.position) panel.style.position = 'relative';
    // The dashboardPanelDescription will use margin-left, so no position is needed.

    let startX = 0;
    let wrapperStartLeft = 0;
    let panelStartLeft = 0;

    liveMapButton.onmousedown = function(e) {
        e.preventDefault();
        startX = e.clientX;
        wrapperStartLeft = parseInt(window.getComputedStyle(wrapper).left, 10) || 0;
        panelStartLeft = parseInt(window.getComputedStyle(panel).left, 10) || 0;
        document.onmousemove = onMouseMove;
        document.onmouseup = onMouseUp;
    };

    function onMouseMove(e) {
        const deltaX = e.clientX - startX;
        let newLeftPanel = panelStartLeft + deltaX;

        // Limit the movement: the wrapper should not go off-screen.
        const minLeft = 0;
        const maxLeft = window.innerWidth - wrapper.offsetWidth;
        newLeftPanel = Math.max(minLeft, Math.min(newLeftPanel, maxLeft));

        // Set both the panel and dashboardPanelDescription with the same value.
        panel.style.left = newLeftPanel + 'px';
        dashboardPanelDescription.style.marginLeft = newLeftPanel + 'px';

        // Optionally: move the wrapper as well if desired.
        wrapper.style.left = Math.max(minLeft, Math.min(wrapperStartLeft + deltaX, maxLeft)) + 'px';
    }

    function onMouseUp() {
        // Save positions to localStorage
        localStorage.setItem('panelLeft', panel.style.left);
        localStorage.setItem('wrapperLeft', wrapper.style.left);
        // Save the same value for dashboard-panel-description since they must be identical.
        localStorage.setItem('dashboardPanelMarginLeft', dashboardPanelDescription.style.marginLeft);
        document.onmousemove = null;
        document.onmouseup = null;
    }
}

addDragFunctionalityToWrapper();

function initializeWrapperPosition() {
    const wrapper = document.getElementById('wrapper');
    const panel = document.querySelector('.panel-100-real');
    const dashboardPanelDescription = document.getElementById('dashboard-panel-description');

    if (!wrapper || !panel || !dashboardPanelDescription) return;

    // Ensure the panel is positioned
    panel.style.position = 'relative';

    // Retrieve saved positions from localStorage
    const storedPanelLeft = localStorage.getItem('panelLeft');
    const storedWrapperLeft = localStorage.getItem('wrapperLeft');
    // We'll use the same value for the dashboard-panel-description
    const storedDashboardMarginLeft = localStorage.getItem('dashboardPanelMarginLeft');

    // If a saved value exists, apply it to both the panel and the dashboard description
    if (storedPanelLeft) {
        panel.style.left = storedPanelLeft;
        dashboardPanelDescription.style.marginLeft = storedPanelLeft;
    } else {
        panel.style.left = '0px';
        dashboardPanelDescription.style.marginLeft = '0px';
    }

    if (storedWrapperLeft) {
        wrapper.style.left = storedWrapperLeft;
    } else {
        wrapper.style.left = '0px';
    }
}

initializeWrapperPosition();

	// Call the initialization and drag functionality setup
	document.addEventListener('DOMContentLoaded', () => {
		setTimeout(() => {
			addDragFunctionalityToWrapper();
		}, 1500); // Wait 1500 ms before calling the functions
	});
	
    // Function to create the toggle button
    function createToggleButton() {
        const toggleButton = document.createElement('div');
        toggleButton.classList.add('tooltip2', 'livemap-corner-button'); // Klasse hinzufügen
        toggleButton.setAttribute('data-tooltip', t('plugin.livemapPlugin.toggleStationList'));
        toggleButton.setAttribute('role', 'button');
        toggleButton.setAttribute('aria-label', t('plugin.livemapPlugin.toggleStationList'));
        toggleButton.innerHTML = '<i class="fa-solid fa-list" aria-hidden="true"></i>';
        toggleButton.style.backgroundColor = 'var(--livemap-list-toggle)';
        toggleButton.style.left = '8px';
        toggleButton.style.cursor = 'pointer';
        toggleButton.addEventListener('mouseenter', () => {
            toggleButton.style.backgroundColor = 'var(--livemap-list-toggle-hover)';
        });
        toggleButton.addEventListener('mouseleave', () => {
            toggleButton.style.backgroundColor = 'var(--livemap-list-toggle)';
        });

        // Add the toggle functionality
        toggleButton.onclick = () => {
            if (!stationListContainer) {
                console.error('stationListContainer is not defined.');
                return;
            }

            const stationListVisible = stationListContainer.style.visibility === 'visible';

            if (stationListVisible) {
                // Hide station list
                stationListContainer.classList.remove('fade-in');
                stationListContainer.classList.add('fade-out');
                stationListContainer.addEventListener('animationend', function handler() {
                    stationListContainer.style.opacity = '0';
                    stationListContainer.style.visibility = 'hidden';
                    stationListContainer.removeEventListener('animationend', handler);
                });

                // Save state to localStorage
                localStorage.setItem('stationListVisible', 'hidden');
            } else {
                // Show station list
                stationListContainer.style.opacity = '1';
                stationListContainer.style.visibility = 'visible';
                stationListContainer.classList.remove('fade-out');
                stationListContainer.classList.add('fade-in');

                // Save state to localStorage
                localStorage.setItem('stationListVisible', 'visible');
							
            }
        };

        return toggleButton;
    }

    // WebSocket setup function
    async function setupWebSocket() {
        if (!websocket || websocket.readyState === WebSocket.CLOSED) {
            try {
                websocket = await window.socketPromise;

                websocket.addEventListener("open", () => {
                    debugLog("WebSocket connected.");
                });

                websocket.addEventListener("message", handleWebSocketMessage);

                websocket.addEventListener("error", (error) => {
                    debugLog("WebSocket error:", error);
                });

                websocket.addEventListener("close", (event) => {
                    debugLog("WebSocket connection closed, retrying in 5 seconds.");
                    setTimeout(setupWebSocket, 5000);
                });

            } catch (error) {
                debugLog("Error during WebSocket setup:", error);
            }
        }
    }

    // Function to create the close button ("X") - LM-014: Apply bluish theme
    function createCloseButton() {
    const closeButton = document.createElement('div');
    closeButton.innerHTML = '×';
    closeButton.style.position = 'absolute';
    closeButton.style.top = '0';
    closeButton.style.bottom = '0';
    closeButton.style.right = '8px';
    closeButton.style.margin = 'auto 0';
    closeButton.style.height = 'fit-content';

    closeButton.style.cursor = 'pointer';
    closeButton.style.color = 'var(--livemap-text)';
    closeButton.style.backgroundColor = 'var(--livemap-bg-secondary)';
    closeButton.style.padding = '4px 8px';
    closeButton.style.paddingLeft = '15px';
    closeButton.style.zIndex = '10';
    closeButton.style.fontSize = '24px';
    closeButton.style.fontWeight = 'bold';
    closeButton.style.borderRadius = '0';

    closeButton.style.transition = 'background-color 0.3s ease';
    
    closeButton.addEventListener('mouseenter', () => {
        closeButton.style.backgroundColor = 'var(--livemap-hover)';
    });
    
    closeButton.addEventListener('mouseleave', () => {
        closeButton.style.backgroundColor = 'var(--livemap-bg-secondary)';
    });

    closeButton.onclick = () => {

        // Speichern der aktuellen Position und Größe
        iframeLeft = parseInt(iframeContainer.style.left);
        iframeTop = parseInt(iframeContainer.style.top);
        iframeWidth = parseInt(iframeContainer.style.width);
        iframeHeight = parseInt(iframeContainer.style.height);

        localStorage.setItem('iframeLeft', iframeLeft);
        localStorage.setItem('iframeTop', iframeTop);
        localStorage.setItem('iframeWidth', iframeWidth);
        localStorage.setItem('iframeHeight', iframeHeight);

        // Animation starten
        iframeContainer.classList.add('fade-out');

        if (stationListContainer) {
            stationListContainer.classList.remove('fade-in');
            stationListContainer.classList.add('fade-out');
            stationListContainer.addEventListener('animationend', function handler() {
                stationListContainer.style.opacity = '0';
                stationListContainer.style.visibility = 'hidden';
                stationListContainer.removeEventListener('animationend', handler);
            });
        }

        // Nach Abschluss der Animation das Element entfernen und Button deaktivieren
        iframeContainer.addEventListener('animationend', () => {
            if (iframeContainer) {
                iframeContainer.remove();
                iframeContainer = null;
            }
            const LiveMapButton = document.getElementById('LIVEMAP-on-off');
            if (LiveMapButton) {
                LiveMapButton.classList.remove('active');       // aktive Klasse entfernen
                LiveMapActive = false;
            }
        });
    };

    return closeButton;
}


    // Create iframe element - matches the original plugin's technique
    // (livemap_original.js: flex-grow:1, width:100%, position:relative - NOT
    // absolutely positioned) so it fills its flex parent (.livemap-maparea)
    // with zero padding/gap, edge-to-edge.
    function createIframe() {
        const iframe = document.createElement('iframe');
        iframe.style.display = 'block';
        iframe.style.boxSizing = 'border-box';
        iframe.style.position = 'relative';
        iframe.style.flexGrow = '1';
        iframe.style.border = 'none';
        iframe.style.borderRadius = '0';
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.margin = '0';
        iframe.style.padding = '0';
        return iframe;
    }


    // Create the iframe header - LM-014: Apply bluish professional theme
    // Rendered as a normal stacked bar (flex child of #movableDiv) directly above
    // the radius bar and map area, per the reference layout.
    function createIframeHeader() {
        const header = document.createElement('div');
        header.classList.add('livemap-header');
        header.style.backgroundColor = 'var(--livemap-bg-secondary)';
        header.style.color = 'var(--livemap-text)';
        header.style.padding = '8px 60px 8px 15px'; // extra right padding to avoid overlapping the close button
        header.style.zIndex = '5';
        header.style.fontWeight = '600';
        header.style.fontSize = '14px';
        // LM-FIX: Title text lives in its own child span (not header.innerHTML) so that
        // later text updates (see createAndInsertIframe's "update existing" branch) only
        // replace this span's content instead of wiping out the whole header - including
        // the close button that gets appended as a sibling of this span. Previously,
        // `existingHeader.innerHTML = ...` on every subsequent frequency update erased the
        // close button from the DOM entirely, which is why it appeared "missing" on a live
        // tuner receiving frequent updates.
        const titleSpan = document.createElement('span');
        titleSpan.classList.add('livemap-header-title');
        titleSpan.style.overflow = 'hidden';
        titleSpan.style.whiteSpace = 'nowrap';
        titleSpan.style.textOverflow = 'ellipsis';
        titleSpan.innerHTML = t('plugin.livemapPlugin.headerTitle');
        header.appendChild(titleSpan);
        return header;
    }



    // LM-016: Default radius (250km) — previously assigned inside the now-removed
    // createIframeFooter(); the footer bar had no visible content and only shrank
    // the map's visible area, so it has been removed and this assignment moved here.
    radius = '250';

    // Reference to the radius selector bar element (flex child of #movableDiv,
    // stacked between the header and the map area)
    let radiusBar = null;

    // Radius options offered by the radius selector bar, in display order.
    const RADIUS_OPTIONS = [
        { value: '50', label: '50', unit: 'KM' },
        { value: '100', label: '100', unit: 'KM' },
        { value: '250', label: '250', unit: 'KM' },
        { value: '500', label: '500', unit: 'KM' },
        { value: 'none', label: t('plugin.livemapPlugin.radiusNone', 'NONE') }
    ];

    // Re-trigger a map reload using the most recently known station/frequency values,
    // so changing the radius immediately updates the iframe without requiring the
    // user to reopen the map. Falls back to the last known globals from
    // handleWebSocketMessage if available.
    function reloadMapWithCurrentRadius() {
        if (!LiveMapActive) return;
        openOrUpdateIframe(picode, freq, stationid, station, city, distance, ps, itu, pol, radius);
    }

    // Function to create the radius selector bar - a flex child of #movableDiv,
    // stacked between the header and the map area, containing only the radius
    // radio-button options (50/100/250/500/NONE km).
    function createRadiusBar() {
        const bar = document.createElement('div');
        bar.id = 'radiusBar';

        RADIUS_OPTIONS.forEach(option => {
            const wrapper = document.createElement('div');
            wrapper.classList.add('radius-option');

            const input = document.createElement('input');
            input.type = 'radio';
            input.name = 'livemap-radius';
            input.id = `radiusOption-${option.value}`;
            input.value = option.value;
            input.checked = (radius === option.value);

            input.addEventListener('change', () => {
                if (input.checked) {
                    radius = option.value;
                    reloadMapWithCurrentRadius();
                }
            });

            const label = document.createElement('label');
            label.htmlFor = input.id;
            label.textContent = option.label;
            if (option.unit) {
                // Own span, so a very narrow panel can drop the unit (CSS .lm-radius-unit).
                const unit = document.createElement('span');
                unit.className = 'lm-radius-unit';
                unit.textContent = ` ${option.unit}`;
                label.appendChild(unit);
            }

            wrapper.appendChild(input);
            wrapper.appendChild(label);
            bar.appendChild(wrapper);
        });

        return bar;
    }

 // Function to open (or create) the IndexedDB database
function openCacheDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('apiCacheDB', 1);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains('apiCache')) {
                db.createObjectStore('apiCache', { keyPath: 'key' });
            }
        };

        request.onsuccess = (event) => {
            resolve(event.target.result);
        };

        request.onerror = (event) => {
            reject('IndexedDB error: ' + event.target.errorCode);
        };
    });
}

// Function to get cached data
function getCachedData(db, key) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(['apiCache'], 'readonly');
        const store = transaction.objectStore('apiCache');
        const request = store.get(key);

        request.onsuccess = (event) => {
            resolve(event.target.result);
        };

        request.onerror = (event) => {
            reject('Failed to get cached data');
        };
    });
}

// Function to cache data with a timestamp
function cacheData(db, key, data) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(['apiCache'], 'readwrite');
        const store = transaction.objectStore('apiCache');

        const cacheEntry = {
            key,
            data,
            cachedAt: Date.now() // Store the current timestamp
        };

        const request = store.put(cacheEntry);

        request.onsuccess = () => {
            resolve();
        };

        request.onerror = (event) => {
            reject('Failed to cache data: ' + event.target.errorCode);
        };
    });
}

// Helper function to check if cached data is older than 7 days
function isCacheExpired(cachedAt) {
    const sevenDaysInMillis = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds
    const currentTime = Date.now();
    return (currentTime - cachedAt) > sevenDaysInMillis;
}

// LM-004: Main function with cache mechanism using fxdetails2.php API
// Whether this user may tune to freq (MHz). Same rule as the tuner page's tuneTo() (web/js/api.js):
// an assigned-frequency list limits tuning to it, no list means the whole band.
function assignedFrequencyList() {
    try {
        if (window.fmscanPresets) return window.fmscanPresets.getState().assignedFrequencies || [];
        return JSON.parse(localStorage.getItem('assignedFrequencies')) || [];
    } catch (_) {
        return [];
    }
}

function canTuneTo(freq) {
    const assigned = assignedFrequencyList();
    return assigned.length === 0 || assigned.some(f => Math.abs(parseFloat(f) - freq) < 0.001);
}

function tuneToStation(freq) {
    if (!canTuneTo(freq)) return;
    if (typeof window.socket === 'undefined' || window.socket.readyState !== WebSocket.OPEN) return;
    const command = `T${Math.round(freq * 1000)}`;
    window.socket.send(command);
    debugLog('WebSocket sending:', command);
}

async function fetchAndCacheStationData(freq, radius, picode, txposLat, txposLon, stationid, pol, foundPI) {

    try {
        const db = await openCacheDB();
        
        // Create a cache key based on the parameters
        const cacheKey = `livemap:v1:${freq}:${picode}:${txposLat}:${txposLon}`;
        
        // Check if data is already in cache
        const cachedData = await getCachedData(db, cacheKey);

        if (cachedData) {
            // Check if the cached data is older than 7 days
            if (!isCacheExpired(cachedData.cachedAt)) {
                debugLog('Returning cached data:', cachedData);
                displayStationData(cachedData.data, txposLat, txposLon, picode, pol, foundPI);
                return;
            } else {
                debugLog('Cache expired, fetching new data...');
            }
        }

        // Only fetch if we have a valid PI code (not '?')
        if (!picode || picode === '?') {
            debugLog('No valid PI code, skipping station data fetch');
            return;
        }

        // LM-004: Use new fxdetails2.php API
        const freqKHz = Math.round(parseFloat(freq) * 1000);
        const apiUrl = `https://api.fmlist.org/fmscan.com/fxdetails2.php?fx=${freqKHz}&pi=${picode}&pos=${txposLat},${txposLon}`;
        
        debugLog('Fetching station data from:', apiUrl);
        const response = await fetch(apiUrl);

        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }

        const data = await response.json();
        debugLog('Fetched data from fxdetails2 API:', data);

        // Check if we got valid data
        if (!data || !data.frequencies || data.frequencies.length === 0) {
            debugLog('No station data returned from API');
            return;
        }

        // Cache the API response with a timestamp
        await cacheData(db, cacheKey, data);

        // Display the station data
        displayStationData(data, txposLat, txposLon, picode, pol, foundPI);

    } catch (error) {
        console.error('Error fetching station data:', error);
    }
}

    // Function to calculate the distance between two geographical points
    function calculateDistance(lat1, lon1, lat2, lon2) {
        const R = 6371; // Radius of the Earth in kilometers
        const dLat = toRadians(lat2 - lat1);
        const dLon = toRadians(lon2 - lon1);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
                  Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }

    // Convert degrees to radians
    function toRadians(degrees) {
        return degrees * (Math.PI / 180);
    }

	// Function to calculate the azimuth (initial bearing) between two geographic points
	function calculateAzimuth(lat1, lon1, lat2, lon2) {
		// Convert latitude and longitude from degrees to radians
		const lat1Rad = lat1 * (Math.PI / 180);
		const lon1Rad = lon1 * (Math.PI / 180);
		const lat2Rad = lat2 * (Math.PI / 180);
		const lon2Rad = lon2 * (Math.PI / 180);

		// Calculate azimuth
		const deltaLon = lon2Rad - lon1Rad;
		const y = Math.sin(deltaLon) * Math.cos(lat2Rad);
		const x = Math.cos(lat1Rad) * Math.sin(lat2Rad) -
				Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(deltaLon);
		let azimuth = Math.atan2(y, x) * (180 / Math.PI); // Convert to degrees

		// Normalize the azimuth to 0-360 degrees
		azimuth = (azimuth + 360) % 360;

		return azimuth; // Azimuth in degrees
	}
	
function receiveGPS() {;	
    // Check if the WebSocket connection exists
    if (!ws || ws.readyState === WebSocket.CLOSED) {
        console.log('Creating a new WebSocket connection...');
        ws = new WebSocket(WEBSOCKET_URL);

		// Event listener to receive data
		ws.addEventListener('message', (event) => {
		try {
			const parsedData = JSON.parse(event.data); // Use event.data
			//console.log(parsedData);
			if (parsedData.type === "GPS" && parsedData.value) {
				const gpsData = parsedData.value;
				const { status, time, lat, lon, alt, mode } = gpsData;
				if (status === "active") {
					Latitude = parseFloat(lat);
					Longitude = parseFloat(lon);
					//console.log('GPS Data Received:', { Latitude, Longitude });
				}
			}
		} catch (error) {
			logError("Error processing WebSocket data:", error);
		}
	});

	} else if (ws.readyState === WebSocket.OPEN) {
        sendMessage(azimuth); // Send the message if the connection is already open
    } else {
        console.error('WebSocket is not open. Current state:', ws.readyState);
    }
};
	

	async function sendRotorPosition(azimuth) {
    let ipAddress = await fetchIpAddress();

    // Check if the WebSocket connection exists
    if (!ws || ws.readyState === WebSocket.CLOSED) {
        console.log('Creating a new WebSocket connection...');
        ws = new WebSocket(WEBSOCKET_URL);

        // Add event listeners for WebSocket events
        ws.addEventListener('open', function () {
            console.log('WebSocket connection established.');
            sendMessage(azimuth); // Send the message when the connection is open
        });

        ws.addEventListener('error', function (error) {
            console.error('WebSocket error:', error);
        });

        ws.addEventListener('close', function () {
            console.log('WebSocket connection closed.');
            ws = null; // Clear the WebSocket reference when closed
        });

        // Add event listener to receive data
        ws.addEventListener('message', function (event) {
            try {
                // Parse the received data
                const parsedData = JSON.parse(event.data);

                // Check if the dataset is of type GPS
                if (parsedData.type === "GPS" && parsedData.value) {
                    const gpsData = parsedData.value;
                    const { status, time, lat, lon, alt, mode } = gpsData;

                    if (status === "active") {
                        Latitude = parseFloat(lat);
                        Longitude = parseFloat(lon);
                        console.log('Updated GPS Coordinates:', { Latitude, Longitude });
                    }
                }
            } catch (error) {
                logError("Error processing WebSocket data:", error);
            }
        });
    } else if (ws.readyState === WebSocket.OPEN) {
        sendMessage(azimuth); // Send the message if the connection is already open
    } else {
        console.error('WebSocket is not open. Current state:', ws.readyState);
    }

    // Function to send the message
    function sendMessage(azimuth) {
        const message = JSON.stringify({
            type: 'Rotor',
            value: azimuth.toString(),
            lock: isTuneAuthenticated,
            source: ipAddress
        });
        ws.send(message);
        console.log('Sent position:', message);
    }
}



	async function displayStationData(data, txposLat, txposLon, picode, pol, foundPI) {
	       // LM-004: Handle new fxdetails2.php API response format
	       if (!data) {
	           debugLog('No data received for station display');
	           return;
	       }

	       const iframeContainer = document.getElementById('movableDiv');

	       if (!stationListContainer) {
	           stationListContainer = document.createElement('div');
	           stationListContainer.style.position = 'absolute';
	           stationListContainer.style.left = `${iframeContainer.offsetLeft}px`;
	           stationListContainer.style.top = `${iframeContainer.offsetTop + iframeContainer.offsetHeight}px`;
	           stationListContainer.style.backgroundColor = 'var(--livemap-bg-secondary)';
	           stationListContainer.style.padding = '15px';
	           stationListContainer.style.borderRadius = '0px 0px 15px 15px';
	           stationListContainer.style.zIndex = '10';
	           stationListContainer.style.maxHeight = '182px';
	           stationListContainer.style.overflowY = 'scroll';
	           stationListContainer.style.visibility = 'visible';
	           stationListContainer.style.boxShadow = '0 4px 6px rgba(0, 0, 0, 0.3)';
	           // Width includes the padding, so the list is exactly as wide as the map panel; the
	           // container lets the table drop columns when the panel is narrow (CSS @container livemaplist).
	           stationListContainer.style.boxSizing = 'border-box';
	           stationListContainer.style.containerType = 'inline-size';
	           stationListContainer.style.containerName = 'livemaplist';
	           document.body.appendChild(stationListContainer);
	       } else {
	           stationListContainer.style.left = `${iframeContainer.offsetLeft}px`;
	           stationListContainer.style.top = `${iframeContainer.offsetTop + iframeContainer.offsetHeight}px`;
	       }

	       stationListContainer.style.msOverflowStyle = 'none';
	       stationListContainer.style.scrollbarWidth = 'none';
	       stationListContainer.style.WebkitOverflowScrolling = 'touch';
	       stationListContainer.style.overflowX = 'hidden';
	       stationListContainer.innerHTML = '';

	       // LM-004: Parse new API format (fxdetails2.php)
	       const filteredStations = [];
	       
	       if (data.frequencies && Array.isArray(data.frequencies)) {
	           // New API format from fxdetails2.php
	           data.frequencies.forEach(item => {
	               filteredStations.push({
	                   id: item.id,
	                   stationid: item.stationid,
	                   station: item.station,
	                   city: item.location,
	                   freq: parseFloat(item.frequency) / 1000, // Convert kHz to MHz
	                   pi: picode, // Use the picode from parameters
	                   dist: parseFloat(item.dist),
	                   azim: parseFloat(item.azim),
	                   erp: 0, // Not provided by this API
	                   pol: pol || 'H', // Use pol from parameters or default to H
	                   itu: '', // Not provided by this API
	                   lat: null, // Not provided by this API
	                   lon: null // Not provided by this API
	               });
	           });
	       }
	       
	       if (filteredStations.length === 0) {
	           debugLog('No stations to display');
	           return;
	       }
		
        const table = document.createElement('table');
        table.style.width = '100%';
        table.style.borderCollapse = 'collapse';
        table.style.fontSize = '13px';
        table.style.backgroundColor = 'var(--livemap-bg-secondary)';
        table.style.borderRadius = '15px';
        table.style.marginBottom = '0px';
        table.style.marginTop = '0px';
        table.style.textAlign = 'left';

        filteredStations.forEach((stationData) => {
            // LM-004: Handle new data structure
            const { station, city, freq: stationFreq, pi: stationPi, erp, id, stationid: sid, dist, azim, pol: stationPol, itu } = stationData;
     
   if (station) {
            
    const row = document.createElement('tr');
    row.style.margin = '0';
    row.style.padding = '0';
    row.style.transition = 'background-color 0.2s ease';

    // Highlight the received station
    if (id === stationid || sid === stationid) {
     row.style.backgroundColor = 'var(--livemap-bg-tertiary)';
    } else if (picode === stationPi && parseFloat(freq) === parseFloat(stationFreq)) {
     row.style.backgroundColor = 'var(--livemap-bg-tertiary)';
    }
    
    // Add hover effect
    row.addEventListener('mouseenter', () => {
     if (id !== stationid && sid !== stationid && !(picode === stationPi && parseFloat(freq) === parseFloat(stationFreq))) {
      row.style.backgroundColor = 'var(--livemap-bg-primary)';
     }
    });
    
    row.addEventListener('mouseleave', () => {
     if (id !== stationid && sid !== stationid && !(picode === stationPi && parseFloat(freq) === parseFloat(stationFreq))) {
      row.style.backgroundColor = 'transparent';
     }
    });

				// Play icon removed per user request

				const freqCell = document.createElement('td');
				freqCell.innerText = `${stationFreq.toFixed(2)} MHz`;
				freqCell.classList.add('lm-col-freq');
				freqCell.style.maxWidth = '100px';
				freqCell.style.width = '100px';
				freqCell.style.paddingLeft = '5px';
				freqCell.style.paddingRight = '25px';
				freqCell.style.color = 'var(--livemap-text)';
				freqCell.style.textAlign = 'right';
				freqCell.style.overflow = 'hidden';
				freqCell.style.whiteSpace = 'nowrap';
				freqCell.style.textOverflow = 'ellipsis';
				// Click the frequency to tune there (as in the original plugin), only when this user
				// may tune it: no assigned list means the whole band. The tuner checks it again.
				if (canTuneTo(stationFreq)) {
					freqCell.style.cursor = 'pointer';
					freqCell.title = t('plugin.livemapPlugin.tuneToFrequency');
					freqCell.addEventListener('mouseover', () => {
						freqCell.style.textDecoration = 'underline';
						freqCell.style.color = 'var(--livemap-accent)';
					});
					freqCell.addEventListener('mouseout', () => {
						freqCell.style.textDecoration = 'none';
						freqCell.style.color = 'var(--livemap-text)';
					});
					freqCell.addEventListener('click', () => tuneToStation(stationFreq));
				}
				row.appendChild(freqCell);

				const piCell = document.createElement('td');
				if (stationPi) {
					piCell.innerText = stationPi;
				}
				piCell.classList.add('lm-col-pi');
				piCell.style.maxWidth = '70px';
				piCell.style.width = '70px';
				piCell.style.paddingLeft = '5px';
				piCell.style.paddingRight = '25px';
				piCell.style.color = 'var(--livemap-text)';
				piCell.style.textAlign = 'right';
				piCell.style.overflow = 'hidden';
				piCell.style.whiteSpace = 'nowrap';
				piCell.style.textOverflow = 'ellipsis';
				row.appendChild(piCell);

				const stationCell = document.createElement('td');
				stationCell.innerText = station;
				stationCell.classList.add('lm-col-station');
				stationCell.style.maxWidth = '160px';
				stationCell.style.width = '160px';
				stationCell.style.paddingLeft = '5px';
				stationCell.style.paddingRight = '5px';
				stationCell.style.color = 'var(--livemap-text)';
				stationCell.style.textAlign = 'left';
				stationCell.style.overflow = 'hidden';
				stationCell.style.whiteSpace = 'nowrap';
				stationCell.style.textOverflow = 'ellipsis';

				if	(PSTRotatorFunctions && azim) {
					// LM-004: Use azimuth from API if available
				      stationCell.title = `${t('plugin.livemapPlugin.turnTheRotorTo')} ${city}${itu ? ' [' + itu + ']' : ''} (${azim}°)`;
					stationCell.style.cursor = 'pointer';

					stationCell.addEventListener('mouseover', () => {
						stationCell.style.textDecoration = 'underline';
						stationCell.style.color = 'var(--livemap-accent)';
					});
				
					stationCell.addEventListener('mouseout', () => {
						stationCell.style.textDecoration = 'none';
						stationCell.style.color = 'var(--livemap-text)';
					});

					stationCell.addEventListener('click', () => {
	
						if (!isTuneAuthenticated) {
							sendToast('warning', t('plugin.livemap'), t('plugin.livemapPlugin.mustBeAuthenticated'), false, false);
						return;
						}
	
						// LM-004: Use azimuth from API
						sendToast('info', t('plugin.livemap'), `${t('plugin.livemapPlugin.turnTheRotorTo')} ${azim} ${t('plugin.livemapPlugin.degrees')}`, false, false);
						sendRotorPosition(azim);
					});

				}

				row.appendChild(stationCell);

				const cityCell = document.createElement('td');
				cityCell.innerText = itu ? `${city} [${itu}]` : city;
				cityCell.classList.add('lm-col-city');
				cityCell.style.maxWidth = '160px';
				cityCell.style.width = '160px';
				cityCell.style.paddingLeft = '5px';
				cityCell.style.paddingRight = '5px';
				cityCell.style.color = 'var(--livemap-text)';
				cityCell.style.textAlign = 'left';
				cityCell.style.overflow = 'hidden';
				cityCell.style.whiteSpace = 'nowrap';
				cityCell.style.textOverflow = 'ellipsis';
				row.appendChild(cityCell);
					
				// LM-004: Add distance cell (from new API)
				if (dist !== undefined && dist !== null) {
					const distCell = document.createElement('td');
					distCell.innerText = `${Math.round(dist)} km`;
					distCell.classList.add('lm-col-dist');
					distCell.style.maxWidth = '80px';
					distCell.style.width = '80px';
					distCell.style.paddingLeft = '5px';
					distCell.style.paddingRight = '15px';
					distCell.style.color = 'var(--livemap-text)';
					distCell.style.textAlign = 'right';
					row.appendChild(distCell);
				}

				// Polarization column removed per user request

				// LM-004: ERP not provided by fxdetails2 API, hide this cell
				if (erp !== undefined && erp !== null && erp > 0) {
					const erpCell = document.createElement('td');
					erpCell.innerText = `${erp.toFixed(2)} kW`;
					erpCell.style.maxWidth = '100px';
					erpCell.style.width = '100px';
					erpCell.style.paddingLeft = '5px';
					erpCell.style.paddingRight = '5px';
					erpCell.style.color = 'var(--livemap-text)';
					erpCell.style.textAlign = 'right';
					erpCell.style.overflow = 'hidden';
					erpCell.style.whiteSpace = 'nowrap';
					erpCell.style.textOverflow = 'ellipsis';

					if (erp < 0.5) {
						// ERP less than 0.5 kW, set background color to purple
						erpCell.style.backgroundColor = '#7800FF';
					} else if (erp >= 0.5 && erp < 5.0) {
						// ERP between 0.5 kW and 5.0 kW, set background color to blue
						erpCell.style.backgroundColor = '#238BFF';
					} else if (erp >= 5.0) {
						// ERP greater than or equal to 5.0 kW, set background color to dark blue
						erpCell.style.backgroundColor = '#0000FF';
					}

					// Append the ERP cell to the row
					row.appendChild(erpCell);
				}
							
				// Append the row to the table
				table.appendChild(row);
				
			}
			
        });

        // Add the table with stations to the station list container
        stationListContainer.appendChild(table);
        stationListContainer.style.width = `${iframeContainer.offsetWidth}px`;

		// LM-004: City cell click functionality disabled - new API doesn't provide lat/lon coordinates
		// This feature would require additional API endpoint or data to re-enable
	};

	// Function to open (or create) the IndexedDB database
    function openCacheDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('apiCacheDB', 1);

            // Create object store if not already present
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains('apiCache')) {
                    db.createObjectStore('apiCache', { keyPath: 'key' });
                }
            };

            // Resolve when successfully opened
            request.onsuccess = (event) => {
                resolve(event.target.result);
            };

            // Reject if an error occurs
            request.onerror = (event) => {
                reject('IndexedDB error: ' + event.target.errorCode);
            };
        });
    }

    // Function to get cached data from the database
    function getCachedData(db, key) {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(['apiCache'], 'readonly');
            const store = transaction.objectStore('apiCache');
            const request = store.get(key);

            // Resolve if data is found
            request.onsuccess = (event) => {
                resolve(event.target.result);
            };

            // Reject if there is an error retrieving data
            request.onerror = (event) => {
                reject('Failed to get cached data');
            };
        });
    }

    // Function to cache data into the IndexedDB database
    function cacheData(db, key, data) {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(['apiCache'], 'readwrite');
            const store = transaction.objectStore('apiCache');
            const request = store.put({ key, data });

            // Resolve when data is successfully cached
            request.onsuccess = () => {
                resolve();
            };

            // Reject if there's an error during caching
            request.onerror = (event) => {
                reject('Failed to cache data: ' + event.target.errorCode);
            };
        });
    }

    // Async function to create or update the iframe based on the provided data
    async function openOrUpdateIframe(picode, freq, stationid, station, city, distance, ps, itu, pol, radius) {
		
        if (!LiveMapActive) return;

        // Called for every tuner message (several per second). Without this early return each call
        // sent a PI check to FMLIST (~10 requests/s per open map) before finding out nothing changed.
        const somethingChanged = freq === '0.0' || (picode !== '?' && picode !== lastPicode) || (freq !== lastFreq)
            || (stationid && stationid !== lastStationId) || (radius !== lastRadius);
        if (!somethingChanged) return;

        // Handle Latitude and Longitude assignment
        if (typeof Latitude === 'undefined' || typeof Longitude === 'undefined') {
            LAT = localStorage.getItem('qthLatitude') || '0';
            LON = localStorage.getItem('qthLongitude') || '0';
        } else {
             LAT = Latitude;
             LON = Longitude;
        }

        // Reference position for the map/table (receiver's location) —
        // formerly could be overridden by a TXPOS toggle, which has been removed (dead/never-rendered feature).
        const txposLat = LAT;
        const txposLon = LON;

        let url;
        // LM-006: Convert frequency from MHz to kHz for API
        const freqKHz = Math.round(parseFloat(freq) * 1000);

        // Validate the PI code directly against the live fxmap.php API rather than a
        // separate lookup source, so newly-added stations aren't rejected just for being
        // absent from some other dataset. Fall back to '?' only if the API itself
        // reports the PI code as invalid (its "5.06" error response).
        let piCodeValid = false;
        let piCodeCheckUrl;
        if (picode && picode !== '?') {
            piCodeCheckUrl = `https://api.fmlist.org/fmscan.com/fxmap.php?fx=${freqKHz}&pi=${picode}&pos=${LAT},${LON}`;
            const piCheckResponse = await fetch(piCodeCheckUrl);
            if (piCheckResponse.ok) {
                const piCheckText = await piCheckResponse.text();
                piCodeValid = !piCheckText.includes('5.06'); // API'nin kendi hata metnine bakılıyor
            }
        }

        if (piCodeValid) {
            url = radius === 'none' ? piCodeCheckUrl : `${piCodeCheckUrl}&r=${radius}`;
        } else if (radius === 'none') {
            url = `https://api.fmlist.org/fmscan.com/fxmap.php?fx=${freqKHz}&pi=?&pos=${txposLat},${txposLon}`;
        } else {
            url = `https://api.fmlist.org/fmscan.com/fxmap.php?fx=${freqKHz}&pi=?&pos=${txposLat},${txposLon}&r=${radius}`;
        }

        const uniqueUrl = `${url}&t=${new Date().getTime()}`;

        // ISSUE-1 FIX: Fetch the raw fxmap.php response and reconstruct a minimal
        // standalone HTML document containing just the map-relevant <head> content
        // (Leaflet CSS/JS links, inline <style>, and the inline <script> that defines
        // initialize()/setMarkers()/setLines()/etc. plus the station data arrays) and
        // the <body> inner content (the #osmMap div + info-window helper div), instead
        // of rendering the full raw page (which includes an unstyled <body> subject to
        // the browser's default UA margin - the source of the visible padding).
        // The onload="initialize()" trigger is preserved on the new <body> so the map
        // still initializes exactly as before; only the outer wrapper's margin/padding
        // is reset to zero. Returns null if fetching/parsing fails for any reason, so
        // the caller can fall back to the original iframe.src behavior.
        async function buildStandaloneMapHtml(fetchUrl) {
            try {
                const response = await fetch(fetchUrl);
                if (!response.ok) {
                    throw new Error(`HTTP error! Status: ${response.status}`);
                }
                const rawHtml = await response.text();

                const headStart = rawHtml.indexOf('<head');
                const headOpenEnd = rawHtml.indexOf('>', headStart);
                const bodyStart = rawHtml.indexOf('<body');
                const bodyOpenEnd = rawHtml.indexOf('>', bodyStart);
                const bodyClose = rawHtml.lastIndexOf('</body>');

                if (headStart === -1 || bodyStart === -1 || bodyClose === -1 ||
                    headOpenEnd === -1 || bodyOpenEnd === -1) {
                    throw new Error('Unexpected fxmap.php response structure');
                }

                // Everything between the end of the opening <head...> tag and the
                // start of the <body...> tag - includes </head> itself, the <link>/
                // inline <style>, and any <script> tags placed after </head> but
                // before <body> (as this API's markup does).
                const headAndScripts = rawHtml.substring(headOpenEnd + 1, bodyStart);

                // Inner content of <body>...</body> (the #osmMap div + info-window div).
                const bodyInner = rawHtml.substring(bodyOpenEnd + 1, bodyClose);

                const standaloneHtml =
                    '<!DOCTYPE html>' +
                    '<html>' +
                    '<head>' +
                    headAndScripts +
                    // ISSUE-1 FOLLOW-UP FIX: The copied inline <script>'s setMapSize()
                    // function actively shrinks #osmMap's width/height in pixels
                    // (subtracting ~24px/60px+ to account for surrounding page chrome
                    // on the original FMLIST site) - that pixel math is what caused the
                    // remaining right/bottom gap here, since our standalone iframe has
                    // no such surrounding chrome. Rather than patching the copied script
                    // text (fragile against upstream changes), force #osmMap back to
                    // fill its container with a high-specificity !important CSS rule,
                    // which overrides the inline style attribute that setMapSize() sets.
                    // NOTE: html,body also need an explicit height:100% - without it,
                    // a percentage height on #osmMap resolves to auto/0 (percentage
                    // heights only work when the full ancestor chain has an explicit
                    // height), which left the map blank when only width/height:100%
                    // was set on #osmMap without sizing its ancestors first.
                    // FMLIST's #osmMap also carries an inline 1px border: with width/height 100%
                    // it overflowed by 2px each way, so the iframe showed scrollbars at the right
                    // and bottom. border-box + no border + overflow:hidden keep the map exactly the
                    // size of the iframe.
                    '<style>html,body{margin:0;padding:0;height:100%;overflow:hidden !important;}#osmMap{box-sizing:border-box !important;border:0 !important;width:100% !important;height:100% !important;margin:0 !important;}.leaflet-bottom.leaflet-left{left:40px !important;}.leaflet-bottom.leaflet-right{right:40px !important;}</style>' +

                    '</head>' +

                    '<body onload="initialize()" style="margin:0;padding:0;">' +
                    bodyInner +
                    '</body>' +
                    '</html>';

                return standaloneHtml;
            } catch (error) {
                debugLog('buildStandaloneMapHtml: falling back to iframe.src due to error:', error);
                return null;
            }
        }

        // Function to create and insert the iframe
        async function createAndInsertIframe() {
            const newIframe = createIframe();
            const header = createIframeHeader();
            const closeButton = createCloseButton();
            const toggleButton = createToggleButton(); // Create the blue toggle button

            const standaloneHtml = await buildStandaloneMapHtml(uniqueUrl);
            if (standaloneHtml) {
                newIframe.srcdoc = standaloneHtml;
            } else {
                // Fallback: original behavior if fetch/parse fails for any reason.
                newIframe.src = uniqueUrl;
            }

            newIframe.style.opacity = '0';

            newIframe.style.transition = 'opacity 0.5s';

            if (!iframeContainer) {
                iframeContainer = document.createElement('div');
                iframeContainer.id = 'movableDiv';
                iframeContainer.style.width = `${iframeWidth}px`;
                iframeContainer.style.height = `${iframeHeight}px`;
                iframeContainer.style.left = `${iframeLeft}px`;
                iframeContainer.style.top = `${iframeTop}px`;
                iframeContainer.style.position = 'fixed';
                iframeContainer.style.opacity = '0';
                iframeContainer.style.transition = 'opacity 0.5s';
                iframeContainer.style.zIndex = '1000';
                iframeContainer.style.overflow = 'hidden';
                // Stacking order top-to-bottom: header bar, radius selector bar, map area
                // (containing the iframe). Close button lives inside the header; toggle
                // button and resizer remain absolute overlays anchored to #movableDiv.
                radiusBar = createRadiusBar();

                const mapArea = document.createElement('div');
                mapArea.classList.add('livemap-maparea');
                mapArea.appendChild(newIframe);

                header.appendChild(closeButton);

                iframeContainer.appendChild(header);
                iframeContainer.appendChild(radiusBar);
                iframeContainer.appendChild(mapArea);
                iframeContainer.appendChild(toggleButton); // Append the toggle button to the container
                document.body.appendChild(iframeContainer);
                addDragFunctionality(iframeContainer);
                addResizeFunctionality(iframeContainer);

                setTimeout(() => {
                    iframeContainer.style.opacity = '1';
                    newIframe.style.opacity = '1';
                }, 200);
            } else {
                const existingMapArea = iframeContainer.querySelector('.livemap-maparea');
                if (existingMapArea) {
                    existingMapArea.appendChild(newIframe);
                } else {
                    iframeContainer.appendChild(newIframe);
                }

                // LM-FIX: Update only the title span's content, not the whole header,
                // so the close button (a sibling element inside the same header) is
                // preserved across repeated frequency/station updates instead of being
                // wiped out by an innerHTML overwrite of the entire header.
                const existingHeader = iframeContainer.querySelector('.livemap-header');
                if (existingHeader) {
                    const existingTitleSpan = existingHeader.querySelector('.livemap-header-title');
                    const titleHTML = !stationid
                        ? `${freq} MHz | ${picode}`
                        : `${freq} MHz | ${picode} | ${t('plugin.livemapPlugin.stationFromLocation', '{station} from {location}').replace('{station}', station).replace('{location}', city)}${itu ? ` [${itu}]` : ''} [${distance} km]`; // no empty [] when the country code is missing
                    if (existingTitleSpan) {
                        existingTitleSpan.innerHTML = titleHTML;
                    } else {
                        // Fallback: title span missing for some reason - recreate it
                        // rather than falling back to innerHTML (which would again wipe
                        // out the close button).
                        const titleSpan = document.createElement('span');
                        titleSpan.classList.add('livemap-header-title');
                        titleSpan.style.overflow = 'hidden';
                        titleSpan.style.whiteSpace = 'nowrap';
                        titleSpan.style.textOverflow = 'ellipsis';
                        titleSpan.innerHTML = titleHTML;
                        existingHeader.insertBefore(titleSpan, existingHeader.firstChild);
                    }
                }


                // Remove old iframes
                const existingIframes = iframeContainer.querySelectorAll('iframe:not(:last-child)');
                existingIframes.forEach(iframe => {
                    iframe.parentNode.removeChild(iframe);
                });

                setTimeout(() => {
                    newIframe.style.opacity = '1';
                }, 200);
            }
        }

        if (freq === '0.0' || (picode !== '?' && picode !== lastPicode) || (freq !== lastFreq) || (stationid && stationid !== lastStationId) || (radius !== lastRadius)) {
            createAndInsertIframe();

            lastPicode = picode;
            lastStationId = stationid;
            lastFreq = freq;
            lastRadius = radius;
            await fetchAndCacheStationData(freq, radius, picode, txposLat, txposLon, stationid, pol, foundPI);
        }
    }


    let previousFreq = null;
    let timeoutId = null;
    let isFirstUpdateAfterChange = false;
    let freq_save;
    let isToggleEnabled = true; // Flag to track if the toggle is enabled
    let longPressTimer = null; // Timer for detecting long press
    let longPressDuration = 1000; // Duration in milliseconds for long press (1 second)
    let isLongPressTriggered = false; // Flag to track whether long press was triggered

    // Find the element with the class "panel-33 hover-brighten" and the ID "freq-container"
    let element = document.querySelector('div.panel-33.hover-brighten#freq-container');

    // Check if the element was found
    if (element) {
        // Add the class "tooltip"
        element.classList.add('tooltip');

        // Add the "data-tooltip" attribute
        element.setAttribute('data-tooltip', t('plugin.livemapPlugin.toggleActualPreviousFrequency'));
    }

    // Find the element with the ID "freq-container"
    const freqContainer = document.getElementById('freq-container');

    const frequencyElement = document.getElementById('data-frequency'); // Get the frequency element

    // Check localStorage for saved toggle state and restore it
    const savedToggleState = localStorage.getItem('toggleEnabled');
    debugLog("Loaded toggle state from localStorage:", savedToggleState);

    // Restore the toggle state if found
    if (savedToggleState === 'false') {
        isToggleEnabled = false; // Restore the toggle state from localStorage
        debugLog("Restoring toggle state: disabled.");
    } else {
        debugLog("Restoring toggle state: enabled.");
    }

    // Define `ensureExistingDiv` function at the start of your code or above `handleWebSocketMessage`
	function ensureExistingDiv(freq_save) {
		let existingDiv = freqContainer.querySelector('.text-small.text-gray');
		if (existingDiv) {
			existingDiv.textContent = freq_save;
		} else {
			existingDiv = document.createElement('div');
			existingDiv.className = 'text-small text-gray hide-phone';
			existingDiv.textContent = freq_save;
			freqContainer.insertBefore(existingDiv, frequencyElement);
		}

		// Ensure freqContainer is a positioned ancestor
		const containerPosition = window.getComputedStyle(freqContainer).position;
		if (containerPosition === 'static') {
			freqContainer.style.position = 'relative';
		}

		// Pin the small freq div absolutely to the top-center of the freq container,
		// so it is unaffected by other plugins changing flex/block layout
		existingDiv.style.position = 'absolute';
		existingDiv.style.top = '46px';
		existingDiv.style.left = '50%';
		existingDiv.style.transform = 'translateX(-50%)';
		existingDiv.style.marginTop = '';
		existingDiv.style.zIndex = '1';

		existingDiv.style.display = isToggleEnabled ? '' : 'none';
		return existingDiv;
	}

    // Add long press event listener to freqContainer for toggling visibility and functionality
    freqContainer.addEventListener('mousedown', () => {
        isLongPressTriggered = false; // Reset the flag on each mousedown
        longPressTimer = setTimeout(() => {
            isLongPressTriggered = true; // Set the flag to true after a long press
            toggleFrequencyFunctions(); // Call the function to toggle visibility and functionality
        }, longPressDuration); // Detect long press after 1 second
    });

    freqContainer.addEventListener('mouseup', () => {
        clearTimeout(longPressTimer); // Clear the timer if mouse is released before long press
    });

    freqContainer.addEventListener('mouseleave', () => {
        clearTimeout(longPressTimer); // Clear the timer if the mouse leaves the container before the press is complete
    });
	
	// Function to handle sending data
	function sendFrequencyData() {
		if (isToggleEnabled) { // Check if the toggle functionality is enabled and data can be sent
			const dataToSend = `T${(parseFloat(freq_save) * 1000).toFixed(0)}`; // Prepare data to send via WebSocket
			socket.send(dataToSend); // Send the data using the WebSocket
			debugLog("WebSocket sending:", dataToSend); // Log the sent data
		}
	}

	// Add a click event listener to the frequency element
	frequencyElement.addEventListener('click', sendFrequencyData);

    async function handleWebSocketMessage(event) {
        try {
            const data = JSON.parse(event.data); // Parse the incoming WebSocket message
			
			// console.log(data);
            
			picode = data.pi; // Extract pi code from data
            freq = data.freq; // Extract frequency from data
            const txInfo = data.txInfo || {}; // absent when no transmitter is identified
            itu = txInfo.itu; // Extract ITU information from transmission info
            city = txInfo.city; // Extract city from transmission info
            station = txInfo.tx; // Extract station from transmission info
            distance = txInfo.dist; // Extract distance from transmission info
            pol = txInfo.pol; // Extract polarization from transmission info
            ps = data.ps; // Extract PS from data
            stationid = txInfo.id; // Extract station ID from transmission info

            // Check if the frequency has changed
            if (freq !== previousFreq) {

                if (frequencyElement) {
                    freq_save = previousFreq;

                    // ensureExistingDiv now handles all positioning
                    const existingDiv = ensureExistingDiv(freq_save);

                } else {
                    console.error('Element with ID "data-frequency" not found.');
                }

                previousFreq = freq; // Update the previous frequency

                isFirstUpdateAfterChange = true; // Set flag for the first update after frequency change

                // Clear any existing timeout
                if (timeoutId) {
                    clearTimeout(timeoutId);
                }

                // Set a timeout to open or update the iframe
                timeoutId = setTimeout(() => {
                    openOrUpdateIframe(picode, freq, stationid, station, city, distance, ps, itu, pol, radius);
                    isFirstUpdateAfterChange = false; // Reset the update flag
                }, 1000);
            } else if (!isFirstUpdateAfterChange) {
                // If the frequency has not changed, just update the iframe
                openOrUpdateIframe(picode, freq, stationid, station, city, distance, ps, itu, pol, radius);
            }
        } catch (error) {
            console.error("Error processing the message:", error); // Log any errors that occur
        }
    }


    // Function to toggle the visibility of newDivElement and the frequency toggle functionality
    function toggleFrequencyFunctions() {
        const existingDiv = freqContainer.querySelector('.text-small.text-gray'); // Check if the div exists

        if (existingDiv) {
            if (isToggleEnabled) {
                existingDiv.style.display = 'none'; // Hide the previous frequency div
                debugLog("Toggling: hiding existingDiv.");
            } else {
                existingDiv.style.display = ''; // Show the previous frequency div
                debugLog("Toggling: showing existingDiv.");
            }
        } else {
            console.warn("existingDiv is null when toggling.");
        }

        isToggleEnabled = !isToggleEnabled; // Toggle the flag to enable/disable the frequency toggle

        // Save the current toggle state in localStorage
        localStorage.setItem('toggleEnabled', isToggleEnabled); 
        debugLog("Saved toggle state to localStorage:", isToggleEnabled);
    }

	// Function to add drag functionality to the iframe
	function addDragFunctionality(element) {
    let offsetX = 0, offsetY = 0, startX = 0, startY = 0;

    element.onmousedown = function(e) {
        // closest(): the corner buttons now hold an icon, which is the click target; checking only
        // the id let a press on the resize icon start a panel drag too.
        if (!e.target.closest('#resizer, .livemap-corner-button')) {
            e.preventDefault();
            startX = e.clientX;
            startY = e.clientY;
            setMapPointerEvents(false);
            document.onmousemove = onMouseMove;
            document.onmouseup = onMouseUp;
        }
    };

    function onMouseMove(e) {
        offsetX = startX - e.clientX;
        offsetY = startY - e.clientY;
        startX = e.clientX;
        startY = e.clientY;

        // Berechne neue Position
        let newLeft = element.offsetLeft - offsetX;
        let newTop = element.offsetTop - offsetY;

        // Begrenzung innerhalb des Fensters
        const windowWidth = window.innerWidth;
        const windowHeight = window.innerHeight;

        // Überprüfen der Grenzen
        if (newLeft < 0) newLeft = 0;
        if (newTop < 0) newTop = 0;
        if (newLeft + element.offsetWidth > windowWidth) {
            newLeft = windowWidth - element.offsetWidth;
        }
        if (newTop + element.offsetHeight > windowHeight) {
            newTop = windowHeight - element.offsetHeight;
        }

        // Setzen der neuen Position
        element.style.left = newLeft + "px";
        element.style.top = newTop + "px";

        if (stationListContainer) {
            stationListContainer.style.left = `${element.offsetLeft}px`;
            stationListContainer.style.top = `${element.offsetTop + element.offsetHeight}px`;
        }
    }

    function onMouseUp() {
        localStorage.setItem('iframeLeft', element.style.left);
        localStorage.setItem('iframeTop', element.style.top);
        document.onmousemove = null;
        document.onmouseup = null;
        setMapPointerEvents(true);
    }
}


    // Function to add resize functionality to the iframe
    function addResizeFunctionality(element) {
        const resizer = document.createElement('div');
        resizer.id = 'resizer';
        resizer.classList.add('tooltip1', 'livemap-corner-button'); // Klasse hinzufügen
        resizer.setAttribute('data-tooltip', t('plugin.livemapPlugin.resizeWindow'));
        resizer.setAttribute('aria-label', t('plugin.livemapPlugin.resizeWindow'));
        // Diagonal arrows (top-left / bottom-right), like the drag direction.
        resizer.innerHTML = '<i class="fa-solid fa-up-right-and-down-left-from-center" style="transform: rotate(90deg);" aria-hidden="true"></i>';
        resizer.style.background = 'var(--livemap-accent)';
        resizer.style.cursor = 'nwse-resize';
        resizer.style.right = '8px';
        element.appendChild(resizer);
        
        resizer.addEventListener('mouseenter', () => {
            resizer.style.background = 'var(--livemap-hover)';
        });
        
        resizer.addEventListener('mouseleave', () => {
            resizer.style.background = 'var(--livemap-accent)';
        });

        resizer.addEventListener('mousedown', initResize);

        // Size from where the drag started (the button sits inside the corner, so the old
        // "pointer minus panel edge" jumped on the first move), limited to the minimum size and
        // to the browser window.
        let startX = 0, startY = 0, startWidth = 0, startHeight = 0;

        function initResize(e) {
            e.preventDefault();
            startX = e.clientX;
            startY = e.clientY;
            startWidth = element.offsetWidth;
            startHeight = element.offsetHeight;
            setMapPointerEvents(false);
            window.addEventListener('mousemove', resize);
            window.addEventListener('mouseup', stopResize);
        }

        function resize(e) {
            const rect = element.getBoundingClientRect();
            const newWidth = Math.round(Math.min(Math.max(startWidth + e.clientX - startX, MIN_PANEL_WIDTH), window.innerWidth - rect.left));
            const newHeight = Math.round(Math.min(Math.max(startHeight + e.clientY - startY, MIN_PANEL_HEIGHT), window.innerHeight - rect.top));
            {
                element.style.width = newWidth + 'px';
                element.style.height = newHeight + 'px';
                // Note: the iframe itself does not need manual width/height here —
                // it fills its container via CSS (flex-grow:1; width/height: 100%,
                // matching the original plugin's box-model, see .livemap-maparea).


                if (stationListContainer) {
                    stationListContainer.style.width = `${newWidth}px`;
                    stationListContainer.style.top = `${element.offsetTop + element.offsetHeight}px`;
                }
            }
        }

        function stopResize() {
            const newWidth = parseInt(element.style.width);
            const newHeight = parseInt(element.style.height);
            localStorage.setItem('iframeWidth', newWidth);
            localStorage.setItem('iframeHeight', newHeight);
            iframeWidth = newWidth;
            iframeHeight = newHeight;
            window.removeEventListener('mousemove', resize);
            window.removeEventListener('mouseup', stopResize);
            setMapPointerEvents(true);
        }
    }

    // While the panel is dragged or resized the map iframe must not take the mouse: over the
    // iframe, mousemove and mouseup go to the map's own document, so the resize stalled and,
    // released over the map, kept following the mouse afterwards.
    function setMapPointerEvents(enabled) {
        document.querySelectorAll('#movableDiv iframe').forEach(frame => {
            frame.style.pointerEvents = enabled ? '' : 'none';
        });
        document.body.style.userSelect = enabled ? '' : 'none';
    }

 function createButton(buttonId) {
  (function waitForFunction() {
    const maxWaitTime = 10000;
    let functionFound = false;

    const observer = new MutationObserver((mutationsList, observer) => {
      if (typeof addIconToPluginPanel === 'function') {
        observer.disconnect();
        // Create the button using addIconToPluginPanel
        addIconToPluginPanel(buttonId, t('plugin.livemap'), "solid", "map", t('plugin.showOnMap'));
        functionFound = true;

        const buttonObserver = new MutationObserver(() => {
          const $pluginButton = $(`#${buttonId}`);
          if ($pluginButton.length > 0) {
            $pluginButton.addClass("hide-phone bg-color-2");

            // Variables for long-press detection
            let isLongPress = false;
            let clickTimeout;

            // mousedown: Start the timer to detect a long press
            $pluginButton.on("mousedown", function(event) {
              isLongPress = false;
              clickTimeout = setTimeout(() => {
                isLongPress = true;
              }, 300); // 300 ms threshold for long press
            });

            // mouseup: If it wasn't a long press, toggle LiveMap
            $pluginButton.on("mouseup", function(event) {
              clearTimeout(clickTimeout);
              if (!isLongPress) {
                LiveMapActive = !LiveMapActive;
                if (LiveMapActive) {
                  // Activation: Add the "active" class
                  $pluginButton.addClass("active");
                  debugLog("LIVEMAP activated.");
                  lastPicode = '?';
                  lastFreq = '0.0';
                  lastStationId = null;
                  openOrUpdateIframe(lastPicode, lastFreq, lastStationId, '', '', '', '', '', '', radius);
                  setTimeout(() => {
                    const storedVisibility = localStorage.getItem("stationListVisible");
                    if (stationListContainer) {
                      if (storedVisibility === "hidden") {
                        $(stationListContainer).css({ opacity: 0, visibility: "hidden" });
                      } else {
                        $(stationListContainer)
                          .css({ opacity: 1, visibility: "visible" })
                          .removeClass("fade-out").addClass("fade-in");
                      }
                    }
                  }, 200);
                } else {
                  // Deactivation: Remove the "active" class
                  $pluginButton.removeClass("active");
                  debugLog("LIVEMAP deactivated.");
                  if (iframeContainer) {
                    iframeLeft = parseInt(iframeContainer.style.left);
                    iframeTop = parseInt(iframeContainer.style.top);
                    iframeWidth = parseInt(iframeContainer.style.width);
                    iframeHeight = parseInt(iframeContainer.style.height);
                    localStorage.setItem("iframeLeft", iframeLeft);
                    localStorage.setItem("iframeTop", iframeTop);
                    localStorage.setItem("iframeWidth", iframeWidth);
                    localStorage.setItem("iframeHeight", iframeHeight);
                    $("iframe").each(function() {
                      $(this).css({ opacity: 0, transition: "opacity 0.5s" });
                    });
                    if (stationListContainer) {
                      $(stationListContainer)
                        .removeClass("fade-in").addClass("fade-out")
                        .one("animationend", function() {
                          $(stationListContainer).css({ opacity: 0, visibility: "hidden" });
                        });
                    }
                    if (iframeContainer) {
                      iframeContainer.classList.add("fade-out");
                      iframeContainer.addEventListener("animationend", function handler() {
                        document.body.removeChild(iframeContainer);
                        iframeContainer = null;
                        iframeContainer.removeEventListener("animationend", handler);
                      });
                    }
                  }
                }
              }
            });

            // mouseleave: Clear the timer if the mouse leaves the button
            $pluginButton.on("mouseleave", function() {
              clearTimeout(clickTimeout);
            });

            // Once the button is found and set up, disconnect the buttonObserver
            buttonObserver.disconnect();
          }
        });
        buttonObserver.observe(document.body, { childList: true, subtree: true });
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    setTimeout(() => {
      observer.disconnect();
      if (!functionFound) {
        console.error(`Function addIconToPluginPanel not found after ${maxWaitTime / 1000} seconds.`);
      }
    }, maxWaitTime);
  })();

  // Additional CSS adjustments for the button
  const aLivemapCss = `
    #${buttonId}:hover {
      color: var(--color-5);
      filter: brightness(120%);
    }
    #${buttonId}.active {
      background-color: var(--color-2) !important;
      filter: brightness(120%);
    }
  `;
  $("<style>")
    .prop("type", "text/css")
    .html(aLivemapCss)
    .appendTo("head");
}

// Create the button with the ID 'LIVEMAP-on-off'
createButton('LIVEMAP-on-off');


	// Function to check if the user is logged in as an administrator
    function checkAdminMode() {
        const bodyText = document.body.textContent || document.body.innerText;
        const compareText1 = t('plugin.loggedInAsAdministrator');
        const compareText2 = t('menu.loggedAsAdmin');
        const compareText3 = t('plugin.loggedInCanControlReceiver');
        isAdminLoggedIn = bodyText.includes(compareText1) || bodyText.includes(`${compareText2}.`);
        isTuneLoggedIn = bodyText.includes(compareText3);

        if (isAdminLoggedIn) {
            console.log(`Admin mode found. PSTRotator Plugin Authentication successful.`);
            isTuneAuthenticated = true;
        } else if (isTuneLoggedIn) {
            console.log(`Tune mode found. PSTRotator Plugin Authentication successful.`);
            isTuneAuthenticated = true;
        }
    }

    setupWebSocket(); // Load WebSocket
	checkAdminMode(); // Check admin mode
	receiveGPS();

	setTimeout(() => {
	// Execute the plugin version check if updateInfo is true and admin ist logged on
	if (updateInfo && isTuneAuthenticated) {
		checkplugin_version();
		}
	}, 200);
	
})();
