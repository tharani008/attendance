
const url = 'https://date.nager.at/api/v3/publicholidays/2026/IN';

fetch(url)
    .then(res => res.text())
    .then(text => console.log(text))
    .catch(err => console.error(err));
