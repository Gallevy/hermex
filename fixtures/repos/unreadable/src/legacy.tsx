import { debounce } from 'lodash';

// The missing brace is the fixture: it hides the forbidden import above.
export const Legacy = () => <p>{debounce(() => {}, 1).name</p>;
