if(process.argv.includes('--panel-worker'))require('./panel-worker');
else if(process.argv.includes('--wallpaper-worker'))require('./wallpaper-worker');
else require('./controller');
