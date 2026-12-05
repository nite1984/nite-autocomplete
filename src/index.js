/**
 * NiteAutocomplete
 * Author: Marco Scattina
 * https://github.com/nite1984/nite-autocomplete
 *
 * Released under the MIT License
 */

/**/
const NiteAutocomplete = (function () {
  "use strict";

  /**/
  const Constructor = function (options) {
    //Default settings
    const defaults = {
      inputSelector: "",
      ajaxSourceUrl: (term) => {
        return term;
      },
      renderDropdownElement: (el) => {
        return el;
      },
      renderSelectedElement: (el) => {
        return el;
      },
      minLength: 3,
      debounceMs: 0,
      disableOnSelect: true,
      disableResetIcon: false,
      selectCallback: null,
      deselectCallback: null,
      searchInputIconClass: "bi-person-fill",
      noResultsText: "No results",
      ajaxErrorCallback: (e) => {
        console.log(e);
      },
    };

    /**/
    const settings = Object.assign({}, defaults, options);
    const searchInput = document.querySelector(settings.inputSelector);

    if (!searchInput) {
      throw new Error("Invalid input element");
    }
    if (
      (settings.selectCallback !== null &&
        typeof settings.selectCallback !== "function") ||
      (settings.deselectCallback !== null &&
        typeof settings.deselectCallback !== "function") ||
      typeof settings.ajaxErrorCallback !== "function" ||
      typeof settings.debounceMs !== "number" ||
      !Number.isFinite(settings.debounceMs) ||
      settings.debounceMs < 0
    ) {
      throw new Error("Invalid args");
    }

    const searchInputIcon = searchInput.parentNode.classList.contains(
      "form-floating",
    )
      ? searchInput.parentNode.parentNode.querySelector(".dropdown-icon")
      : searchInput.parentNode.querySelector(".dropdown-icon");
    //const searchInputIcon = searchInput.parentNode.querySelector('.dropdown-icon');
    const dropdownMenu = document.createElement("div");

    dropdownMenu.classList.add("dropdown-menu", "w-100");
    searchInput.insertAdjacentElement("afterend", dropdownMenu);

    // if (!searchInputIcon) {
    //     dropdownMenu.classList.add('dropdown-menu', 'w-100');
    //     searchInput.insertAdjacentElement('afterend', dropdownMenu);
    // } else {
    //     dropdownMenu.classList.add('dropdown-menu');
    //     searchInputIcon.parentNode.parentNode.insertAdjacentElement('afterend', dropdownMenu);
    // }

    const keys = {
      up: 38,
      down: 40,
      enter: 13,
    };
    let requestInFlight = false;
    let pendingTerm = null;
    let debounceTimer = null;
    let searchVersion = 0;
    let isComposing = false;
    let lastInputValue = searchInput.value;
    let searchResults = [];
    let selectedElement = null;
    const publicAPIs = {};

    //MS-20261205 - Annulla la ricerca in attesa e il relativo timer
    function clearPendingSearch() {
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      pendingTerm = null;
    }

    //MS-20261205 - Invalida i risultati della ricerca precedente
    function invalidateSearch() {
      searchVersion += 1;
      clearPendingSearch();
      searchResults = [];
      dropdownMenu.innerHTML = "";
      dropdownMenu.classList.remove("show");
    }

    //MS-20261205 - Esegue una sola richiesta alla volta e recupera l'ultimo termine
    function startPendingSearch() {
      if (requestInFlight || pendingTerm === null) {
        return;
      }

      const term = pendingTerm;
      const requestVersion = searchVersion;
      pendingTerm = null;
      requestInFlight = true;

      fetchSearchResults(term)
        .then((res) => {
          if (
            requestVersion !== searchVersion ||
            searchInput.value.trim() !== term
          ) {
            return;
          }
          searchResults = res;
          renderSearchResults();
        })
        .catch((error) => {
          settings.ajaxErrorCallback(error);
        })
        .finally(() => {
          requestInFlight = false;
          startPendingSearch();
        });
    }

    //MS-20261205 - Programma la ricerca dopo una modifica del campo
    function handleSearchInput(force = false) {
      const value = searchInput.value;
      if (!force && value === lastInputValue) {
        return;
      }

      lastInputValue = value;
      invalidateSearch();
      const term = value.trim();
      if (term.length < settings.minLength) {
        return;
      }

      if (settings.debounceMs === 0) {
        pendingTerm = term;
        startPendingSearch();
        return;
      }

      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        if (searchInput.value.trim() === term) {
          pendingTerm = term;
          startPendingSearch();
        }
      }, settings.debounceMs);
    }

    //MS-20261205 - Cerca quando l'utente modifica il valore del campo
    searchInput.addEventListener(
      "input",
      function (event) {
        if (isComposing || event.isComposing) {
          invalidateSearch();
          return;
        }
        handleSearchInput();
      },
      false,
    );

    //MS-20261205 - Sospende la ricerca durante la composizione del testo
    searchInput.addEventListener("compositionstart", function () {
      isComposing = true;
      invalidateSearch();
    });

    //MS-20261205 - Cerca il testo completo al termine della composizione
    searchInput.addEventListener("compositionend", function () {
      isComposing = false;
      handleSearchInput(true);
    });

    //Selezione risultato
    dropdownMenu.addEventListener(
      "mousedown",
      function (e) {
        e.preventDefault();

        let dropdownItem = e.target.closest(".dropdown-item");
        if (dropdownItem && !dropdownItem.classList.contains("disabled")) {
          updateSelection(searchResults[dropdownItem.dataset.index]);
        }
      },
      false,
    );

    //Annulla selezione (click su icona)
    if (searchInputIcon) {
      searchInputIcon.addEventListener("click", function (e) {
        e.preventDefault();

        if (
          settings.disableResetIcon == false &&
          searchInput.value != "" /*&& searchInput.disabled == true*/
        ) {
          resetSelection();
        }
      });
    }

    //Focus out input ricerca
    searchInput.addEventListener("focusout", function (e) {
      if (!e.relatedTarget || !e.relatedTarget.matches(".dropdown-item")) {
        dropdownMenu.classList.remove("show");
      }
    });

    //Focus in input ricerca
    searchInput.addEventListener("focusin", function (e) {
      if (searchInput.value != "") {
        dropdownMenu.classList.add("show");
      }
    });

    //MS-20261205 - Scorre solo i risultati selezionabili con le frecce
    searchInput.addEventListener("keydown", function (e) {
      let activeItem = dropdownMenu.querySelector("a.active:not(.disabled)");

      if (e.which === keys.up || e.which === keys.down) {
        const items = dropdownMenu.querySelectorAll(
          "a.dropdown-item:not(.disabled)",
        );
        if (items.length === 0) {
          return;
        }
        if (activeItem) {
          activeItem.classList.remove("active");
        }

        if (e.which === keys.down) {
          if (!activeItem || activeItem === items.item(items.length - 1)) {
            activeItem = items.item(0);
          } else {
            activeItem = activeItem.nextElementSibling;
          }
        } else {
          if (!activeItem || activeItem === items.item(0)) {
            activeItem = items.item(items.length - 1);
          } else {
            activeItem = activeItem.previousElementSibling;
          }
        }
        activeItem.classList.add("active");
      } else if (e.which === keys.enter) {
        e.preventDefault();
        if (activeItem) {
          updateSelection(searchResults[activeItem.dataset.index]);
        }
      }
    });

    //MS-20261205 - Codifica il termine non codificato in un parametro della query
    function getSearchUrl(term) {
      const url = settings.ajaxSourceUrl(term);
      if (typeof url !== "string") {
        return url;
      }

      const encodedTerm = encodeURIComponent(term);
      if (encodedTerm === term) {
        return url;
      }

      const queryStart = url.indexOf("?");
      if (queryStart === -1) {
        return url;
      }

      const rawValue = "=" + term;
      let valueStart = url.indexOf(rawValue, queryStart);

      while (valueStart !== -1) {
        const valueEnd = valueStart + rawValue.length;
        const nextCharacter = url[valueEnd];

        if (nextCharacter === undefined || nextCharacter === "&" || nextCharacter === "#") {
          return url.slice(0, valueStart + 1) + encodedTerm + url.slice(valueEnd);
        }

        valueStart = url.indexOf(rawValue, valueStart + 1);
      }

      return url;
    }

    /**/
    async function fetchSearchResults(term) {
      const req = await fetch(getSearchUrl(term), {
        method: "GET",
        headers: {
          "X-Requested-With": "XMLHttpRequest",
        },
      });

      if (!req.ok) {
        throw new Error(`HTTP error - status: ${req.status}`);
      } else {
        return await req.json();
      }
    }

    /**/
    function renderSearchResults() {
      if (searchResults.length > 0) {
        searchResults.forEach((el, i) => {
          let a = document.createElement("a");
          a.classList.add("dropdown-item", "text-truncate");
          a.href = "#";
          a.innerHTML = settings.renderDropdownElement(el);
          a.dataset.index = i;
          dropdownMenu.appendChild(a);
        });
      } else {
        let a = document.createElement("a");
        a.classList.add("dropdown-item", "text-truncate", "disabled");
        a.href = "#";
        a.innerHTML = settings.noResultsText;
        dropdownMenu.appendChild(a);
      }

      dropdownMenu.classList.add("show");
    }

    /**/
    function updateSelection(el) {
      invalidateSearch();
      selectedElement = el;
      searchInput.value = settings.renderSelectedElement(el);
      lastInputValue = searchInput.value;

      if (settings.disableOnSelect) {
        searchInput.disabled = true;
        if (searchInputIcon != null && settings.disableResetIcon == false) {
          searchInputIcon.classList.remove(settings.searchInputIconClass);
          searchInputIcon.classList.add(
            "bi",
            "bi-x-lg",
            "text-danger",
            "pointer",
          );
        }
      }
      if (settings.selectCallback != null) {
        settings.selectCallback(el);
      }
    }

    /**/
    function resetSelection() {
      invalidateSearch();
      selectedElement = null;
      searchInput.value = "";
      lastInputValue = "";
      searchInput.disabled = false;
      if (searchInputIcon != null) {
        searchInputIcon.classList.remove(
          "bi",
          "bi-x-lg",
          "text-danger",
          "pointer",
        );
        searchInputIcon.classList.add(settings.searchInputIconClass);
      }
      if (settings.deselectCallback != null) {
        settings.deselectCallback();
      }
    }

    //Public Interface

    /**/
    publicAPIs.getSelectedElement = function () {
      return selectedElement;
    };

    /**/
    publicAPIs.setSelectedElement = function (element) {
      updateSelection(element);
    };

    /**/
    publicAPIs.reset = function () {
      resetSelection();
    };

    /**/
    publicAPIs.disableResetIcon = function () {
      settings.disableResetIcon = true;
      if (searchInputIcon) {
        searchInputIcon.classList.remove(
          "bi",
          "bi-x-lg",
          "text-danger",
          "pointer",
        );
        searchInputIcon.classList.add("bi", settings.searchInputIconClass);
      }
    };

    /**/
    publicAPIs.enableResetIcon = function () {
      settings.disableResetIcon = false;
    };

    return publicAPIs;
  };

  return Constructor;
})();

module.exports = NiteAutocomplete;
