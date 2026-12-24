package com.cloudnative.changerequest;

public enum ChangeRequestTargetKind {
    override,
    template,
    /** Puts back the values from before or after an earlier change. */
    restore,
    /** Replaces the templates selected by a project's default scope. */
    selection
}
