# Offer Checkout Clone

A simple static multi-page clone with Product → Address → Payment flow.

## Run

Open `index.html` using a simple static server. Examples:

```bash
# Python 3
python3 -m http.server -d /workspace/site-clone 8080
# or Node
npx serve /workspace/site-clone -l 8080 --single
```

Then visit `http://localhost:8080/index.html`.

## Notes
- State is stored in `localStorage`.
- Payment is mocked; no real processing happens.