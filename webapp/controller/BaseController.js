sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/UIComponent",
    "sap/m/library",
    'sap/ui/model/Filter',
    'sap/ui/model/FilterOperator',
    "sap/ui/core/format/DateFormat"
], function (Controller, UIComponent, mobileLibrary, Filter, FilterOperator, DateFormat) {
    "use strict";

    // shortcut for sap.m.URLHelper
    var URLHelper = mobileLibrary.URLHelper;

    return Controller.extend("zcantu.zcablibillind.controller.BaseController", {
        /**
         * Convenience method for accessing the router.
         * @public
         * @returns {sap.ui.core.routing.Router} the router for this component
         */
        getRouter: function () {
            return UIComponent.getRouterFor(this);
        },

        /**
         * Convenience method for getting the view model by name.
         * @public
         * @param {string} [sName] the model name
         * @returns {sap.ui.model.Model} the model instance
         */
        getModel: function (sName) {
            return this.getView().getModel(sName);
        },

        /**
         * Convenience method for setting the view model.
         * @public
         * @param {sap.ui.model.Model} oModel the model instance
         * @param {string} sName the model name
         * @returns {sap.ui.mvc.View} the view instance
         */
        setModel: function (oModel, sName) {
            return this.getView().setModel(oModel, sName);
        },

        /**
         * Getter for the resource bundle.
         * @public
         * @returns {sap.ui.model.resource.ResourceModel} the resourceModel of the component
         */
        getResourceBundle: function () {
            return this.getOwnerComponent().getModel("i18n").getResourceBundle();
        },

        getText: function (sText, aPlaceholder, bIgnoreFails) {
            return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sText, aPlaceholder, bIgnoreFails);
        },

        /**
         * Event handler when the share by E-Mail button has been clicked
         * @public
         */
        onShareEmailPress: function () {
            var oViewModel = (this.getModel("objectView") || this.getModel("worklistView"));
            URLHelper.triggerEmail(
                null,
                oViewModel.getProperty("/shareSendEmailSubject"),
                oViewModel.getProperty("/shareSendEmailMessage")
            );
        },

        pushGenericControlFilter: function (sFilterName, aFilterBlock) {
            try {
                let aFilter = this.getView().byId(sFilterName).getFilter();
                if (aFilter) {
                    aFilterBlock.push(aFilter)
                }
            } catch {
            }

        },

        pushDateControlFilter: function (sDatePickerFilterName, sODataFieldName, aFilterBlock) {
            try {
                let aFilter = this.getDateRangeAsFilter(sDatePickerFilterName, sODataFieldName)
                if (aFilter) {
                    aFilterBlock.push(aFilter)
                }
            } catch {
            }

        },

        getDateRangeAsFilter: function (sDateControlId, sPathName) {
            let aFilterSingle = [];
            const oDate = this.getView().byId(sDateControlId);

            const oFormatDate = DateFormat.getDateTimeInstance({
                pattern: "yyyy-MM-ddTKK:mm:ss"
            });

            if (oDate.getDateValue()) {
                let sDateFrom = new Date(oFormatDate.format(oDate.getDateValue()));
                let sDateTo = "";
                if (oDate.getSecondDateValue()) {
                    sDateTo = new Date(oFormatDate.format(oDate.getSecondDateValue()));
                } else {
                    sDateTo = sDateFrom;
                }

                aFilterSingle.push(new Filter(sPathName, FilterOperator.BT, sDateFrom, sDateTo));
                return new Filter(aFilterSingle, false);
            }
        },

        _ManualFilterArray: function (aData, aFiltersBlock) {
                const oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
        pattern: "yyyy-MM-dd",
        UTC: true
    });

    const aProcessedFilters = aFiltersBlock.map(oFilter => {
        const oSubFilter = oFilter.aFilters[0]; 
        const sPath = oSubFilter.sPath;
        const sOperator = oSubFilter.sOperator;
        const vValue1 = oDateFormat.format(new Date(oSubFilter.oValue1));
        const vValue2 = oDateFormat.format(new Date(oSubFilter.oValue2));
        return { sPath, sOperator, vValue1, vValue2 };
    });

    return aData.filter(oItem => {
        return aProcessedFilters.every(({ sPath, sOperator, vValue1, vValue2 }) => {
            const itemValue = oItem[sPath];

            switch (sOperator) {
                case FilterOperator.EQ:
                    return itemValue === vValue1;
                case FilterOperator.NE:
                    return itemValue !== vValue1;
                case FilterOperator.BT:
                    return itemValue >= vValue1 && itemValue <= vValue2;
                case FilterOperator.Contains:
                    return itemValue?.includes?.(vValue1);
                case FilterOperator.LT:
                    return itemValue < vValue1;
                case FilterOperator.GT:
                    return itemValue > vValue1;
                case FilterOperator.LE:
                    return itemValue <= vValue1;
                case FilterOperator.GE:
                    return itemValue >= vValue1;
                default:
                    return true;
            }
        });
    });
}
    });

});