const fs = require('fs');
const path = require('path');
const dir = 'src';
fs.readdirSync(dir).filter(f => f.endsWith('.js')).forEach(f => {
  const p = path.join(dir, f);
  let c = fs.readFileSync(p, 'utf8');
  // Replace the URL part
  c = c.replace(/http:\/\/localhost:8081/g, 'http://${window.location.hostname}:8081');
  
  // Fix single/double quotes wrapping template literals to use backticks
  c = c.replace(/'(http:\/\/\$\{window\.location\.hostname\}:8081[^']*)'/g, '`$1`');
  c = c.replace(/\"(http:\/\/\$\{window\.location\.hostname\}:8081[^\"]*)\"/g, '`$1`');
  
  fs.writeFileSync(p, c);
});
console.log('Fixed URLs successfully!');
