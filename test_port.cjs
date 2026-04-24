const express = require('express');
const app = express();
app.listen(8081, '0.0.0.0', () => {
    console.log('Successfully bound to port 8081');
    process.exit(0);
});
