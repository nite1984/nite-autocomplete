# nite-autocomplete

## Install

```
npm i @nite1984/nite-autocomplete
```

```
import NiteAutocomplete from '@nite1984/nite-autocomplete';

window.NiteAutocomplete = NiteAutocomplete;
```

## Example Usage

##### Initialization
```
const autocomplete = new NiteAutocomplete({
    inputSelector: '#input-autocomplete',
    ajaxSourceUrl: (term) => {
        return 'my/autocomplete/route?term=' + encodeURIComponent(term);
    },
    renderDropdownElement: (el) => {
        return el.name + ' ' + el.surname;
    },
    renderSelectedElement: (el) => {
        return el.name + ' ' + el.surname;
    },
    selectCallback: (el) => {
        window.location.href = '/profile/' + el.id;
    }
});
```

##### Return the current selected item (null if selection is empty)
```
autocomplete.getSelectedElement();
```

##### Manually set the current selected element (Note that the provided object can have any field, this is just an example)
```
autocomplete.setSelectedElement({
    id: 1,
    name: 'John',
    surname: 'Doe'
});
```

##### Reset selection
```
autocomplete.reset();
```

##### Disable the reset icon functionality
```
autocomplete.disableResetIcon();
```

##### Re-enable the reset icon functionality
```
autocomplete.enableResetIcon();
```

## Available Options

```
//Default settings
const defaults = {
    inputSelector: '',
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
    searchInputIconClass: 'bi-person-fill',
    noResultsText: 'No results',
    ajaxErrorCallback: (e) => {
        console.log(e);
    }
};
```

## Search behavior

The package starts searching when the input changes and its trimmed value has at least `minLength` characters. Paste and cut work like typing. Only one request runs at a time; when the input changes during a request, only the latest eligible term is searched next. Results from older input values are not displayed. Selection and `reset()` discard pending results.

Searches start immediately by default. Set `debounceMs: 200` (or another non-negative number of milliseconds) to wait until typing pauses. The default of `0` keeps existing request timing. Terms shorter than `minLength`, selection, and reset cancel a waiting search.

`ajaxSourceUrl(term)` receives the trimmed term. If the callback places that exact term as a complete query parameter value without encoding it (for example, `?term=` followed by `term`), the package encodes it before fetching. Already encoded query values are left unchanged. Continue to use `encodeURIComponent(term)` in new callbacks, especially when putting the term in a path or transforming it before adding it to a URL. The package sends a GET request with `X-Requested-With: XMLHttpRequest` and expects a JSON array.

`renderDropdownElement(item)` returns HTML, which is inserted into the dropdown. Escape untrusted values when building that HTML. `renderSelectedElement(item)` sets the input value.

## Browser checks

Open `tests/browser.html` in a browser. It runs dependency-free checks for slow responses, the latest term, debounce, errors, keyboard selection, reset, mouse selection, and text composition. The page displays PASS or FAIL for each check.
