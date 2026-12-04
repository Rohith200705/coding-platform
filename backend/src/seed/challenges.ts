import problemsJson from './problems.json';
import cProblemsJson from './c-problems.json';
import cppProblemsJson from './cpp-problems.json';
import javaProblemsJson from './java-problems.json';
import webProblemsJson from './web-problems.json';
import dsProblemsJson from './ds-problems.json';

const withCourse = (problems: any[], course: string) =>
  problems.map((p) => ({
    ...p,
    course,
    level: p.level ?? Math.ceil(p.day / 15),
  }));

export const allPythonChallenges = withCourse(problemsJson, 'python');
export const allCChallenges = withCourse(cProblemsJson, 'c');
export const allCppChallenges = withCourse(cppProblemsJson, 'cpp');
export const allJavaChallenges = withCourse(javaProblemsJson, 'java');
export const allWebChallenges = withCourse(webProblemsJson, 'web');
export const allDSChallenges = withCourse(dsProblemsJson, 'data-structure');
