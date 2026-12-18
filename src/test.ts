// This file is required by karma.conf.js and loads recursively all the .spec and framework files

import 'zone.js/testing';
import { provideZoneChangeDetection } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';

// First, initialize the Angular testing environment.
getTestBed().initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());

// Since Angular 21 the TestBed is zoneless by default; the app still runs with zone.js (see main.ts),
// so the specs run the same way.
beforeEach(() => TestBed.configureTestingModule({ providers: [provideZoneChangeDetection()] }));
