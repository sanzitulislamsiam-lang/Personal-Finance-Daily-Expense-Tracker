<?php

/*
| Background jobs, one file per feature in routes/schedule.
| During development keep this running in a second terminal:
|     php artisan schedule:work
*/

foreach (glob(__DIR__.'/schedule/*.php') as $file) {
    require $file;
}
