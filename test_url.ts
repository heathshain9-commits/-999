import https from 'https';

https.get('https://upload.wikimedia.org/wikipedia/commons/4/4b/Guzheng_-_Spring_River_Flower_Moon_Night.ogg', (res) => {
  console.log('Status:', res.statusCode);
});
