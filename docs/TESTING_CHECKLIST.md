# Testing checklist

Things to try by hand on a real phone. The logic is covered by `pnpm test:ci`.

## Sign in
- [ ] The email arrives, and both the link and the code work
- [ ] A wrong code shows an error
- [ ] Signing in with the code works from the Home Screen app
- [ ] Signing in with Google opens the same account as the email code
- [ ] Log a workout at /try, then sign up: it's there

## Workout
- [ ] Last time's numbers are filled in
- [ ] Tick, edit, add, swap and skip an exercise
- [ ] Turn on flight mode, change a weight, turn it off: it saves
- [ ] Close the app, turn on flight mode, open it: today's workout is there, and what you log saves later
- [ ] The rest timer beeps, and music keeps playing
- [ ] Finish, then change something
- [ ] A workout that runs past midnight stays on the day it started

## Routine
- [ ] Start from a template, rename a day, reorder and save
- [ ] Paste a routine from Notes, check it, save, and see the weights on Today
- [ ] Paste into a routine you already have: same-named days are replaced and history stays
- [ ] Past workouts stay the same after the routine changes

## History and progress
- [ ] Edit and delete an old workout
- [ ] Charts match the log, in kg and in lb
- [ ] The CSV opens in a spreadsheet app

## Leagues
- [ ] Create one, send the invite to someone new: they sign up, pick a username and land in it
- [ ] Points match the week's workouts, and change when one is deleted
- [ ] Removing someone stops the old link
- [ ] Reporting a name in the public league emails you once, and the link removes it

## Your data
- [ ] Reset account clears the routine, workouts and progress, and stays signed in
- [ ] Delete account signs out and removes everything

## Home Screen
- [ ] The tutorial ends with how to add it, with a button on Android
- [ ] The install steps match the phone
- [ ] The icon, tabs and bottom bar look right
