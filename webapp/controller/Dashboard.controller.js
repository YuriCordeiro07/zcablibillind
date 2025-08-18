sap.ui.define([
    "./BaseController",
    "sap/ui/model/json/JSONModel",
    'sap/ui/model/Filter',
    "sap/ui/core/format/DateFormat",
    'sap/ui/model/FilterOperator'
],
    /**
     * @param {typeof sap.ui.core.mvc.Controller} Controller
     */
    function (BaseController, JSONModel, Filter, DateFormat, FilterOperator) {
        "use strict";

        return BaseController.extend("zcantu.zcablibillind.controller.Dashboard", {
            onInit: function () {
                this._initViewModel();
                this._initBillingIndModel();
                this._initDateFilter();
                this._SettingsGraphic();
            },

            _SettingsGraphic: function () {
                const oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
                    pattern: "MMMM/yyyy",
                    UTC: true
                });

                const currrentMonth = oDateFormat.format(new Date());

                this.byId("idTitleVizMicroChart").setText(this.getText("GraphicName") + ' ' + currrentMonth.charAt(0).toUpperCase() + currrentMonth.slice(1));

                this.getView().byId("idVizFrame").setVizProperties({
                    valueAxis: {
                        title: {
                            visible: false
                        }
                    },
                    categoryAxis: {
                        title: {
                            visible: false
                        }
                    },
                    plotArea: {
                        dataLabel: {
                            visible: false,
                        },
                        colorPalette: ["#480887"]
                    },
                    title: {
                        visible: true,
                        text: this.getText("GraphicName") + ' ' + currrentMonth.charAt(0).toUpperCase() + currrentMonth.slice(1),
                    }
                })

            },

            _initViewModel: function () {

                let oViewModel = {
                    busy: false,
                    titleStyle: "H1",
                    lastSearchDate: "",
                    lastSearchDateVisible: false,
                    autoRefresh: false,
                }

                const oDevice = this.getOwnerComponent().getModel("device")

                if (oDevice.getData().system.phone) {
                    this.byId('idVizFrame').setVisible(false)
                    this.byId('idVizMicroChart').setVisible(true)
                    this.byId('idTitleVizMicroChart').setVisible(true)


                } else {
                    this.byId('idVizFrame').setVisible(true)
                    this.byId('idVizMicroChart').setVisible(false)
                    this.byId('idTitleVizMicroChart').setVisible(false)

                }

                this.setModel(new JSONModel(oViewModel), "viewModel")

            },

            _initBillingIndModel: function () {
                this.setModel(new JSONModel({
                    BillingSumByBU: [],
                }), "BillingInd")
            },

            onFilterSearch: function (oEvent) {
                var that = this;
                let aFilter = this._getFilters();

                this.getModel("viewModel").setProperty("/lastSearchDate", new Date())
                this.getModel("viewModel").setProperty("/lastSearchDateVisible", true)

                this.getView().getModel("viewModel").setProperty("/busy", true)

                let bState = this.getView().byId("autoRefreshSwitch").getState();
                if (bState) {
                    this._startAutomaticSearchInterval()
                }

                this.getView().getModel().read("/Z_C_BLI_BillingIndicator", {
                    filters: aFilter,
                    success: function (oData) {
                        that.getView().getModel("viewModel").setProperty("/busy", false)
                        that._fillBillingByBU(oData.results);
                    }
                })
            },

            onBusinessUnitFilterInitialized: function (oEvent) {

                let filter = this.getView().byId("BusinessUnitFilter")

                let aInitialBusinessUnit = ["B2B", "B2C", "B2FLEET", "OHT", "SPI", "SPU", "SPX"]
                filter._oMultiComboBox.setSelectedKeys(aInitialBusinessUnit)

            },

            _startAutomaticSearchInterval: function () {
                var self = this;
                var bintervalStarted = self.getView().getModel("viewModel").getProperty("/intervalSearchStarted")

                if (!bintervalStarted) {
                    self.getView().getModel("viewModel").setProperty("/intervalSearchStarted", true)
                    this.searchIntervalHandle = setInterval(function () {
                        self.onFilterSearch()
                    }, 300000);
                }
            },

            _getFilters: function () {
                let aFilter = [];
                let aFiltersBlock = [];
                let oDateTo = new Date();
                let oDateFrom = this._GetDateFrom(); //new Date(new Date().getFullYear(), new Date().getMonth(), 1);

                this.pushGenericControlFilter("CompanyCodeFilter", aFiltersBlock);
                this.pushGenericControlFilter("PlantFilter", aFiltersBlock);
                this.pushGenericControlFilter("SalesOfficeFilter", aFiltersBlock);
                //this.pushDateControlFilter("BillingDateFilter", "BillingDate", aFiltersBlock);
                aFiltersBlock.push(new Filter("BillingDate", FilterOperator.BT, oDateFrom, oDateTo))
                aFilter.push(new Filter(aFiltersBlock, true));

                return aFilter;
            },

            _GetDateFrom: function () {
                let aFiltersBlock = [];
                let oDateFrom = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
                this.pushDateControlFilter("BillingDateFilter", "BillingDate", aFiltersBlock)
                if (aFiltersBlock[0].aFilters[0].oValue1 < oDateFrom) {
                    oDateFrom = aFiltersBlock[0].aFilters[0].oValue1;
                }

                return oDateFrom

            },

            _initDateFilter: function () {

                const oFormatDate = DateFormat.getDateTimeInstance({
                    pattern: "yyyy-MM-dd",
                });

                let oDateTo = new Date();

                let deliveryCreatedOn = this.getView().byId("BillingDateFilter")
                deliveryCreatedOn.setValue(oFormatDate.format(oDateTo))
            },

            _fillBillingByBU: function (aBillingByBU) {
                const oDevice = this.getOwnerComponent().getModel("device")
                this.getModel("BillingInd").setProperty("/BillingSumByBU", null)

                let aBillingSumByBU = [];

                let aBillingFilterBU = this._getBillingByBU(aBillingByBU)

                aBillingFilterBU = this._convDateBillingFilterBU(aBillingFilterBU);

                let aBussinessUnit = [...new Set(aBillingFilterBU.map(BillingFilterBU => BillingFilterBU.BusinessUnit))];

                aBussinessUnit.forEach(BussinessUnit => {

                    let BillingSumByBU = {}

                    BillingSumByBU.BusinessUnit = BussinessUnit;

                    BillingSumByBU.DailyRevenue = this._getDailyRevenue(aBillingFilterBU, BussinessUnit);
                    BillingSumByBU.DailyBilling = this._getDailyBilling(aBillingFilterBU, BussinessUnit);
                    BillingSumByBU.TotalToday = this._getTotalToday(BillingSumByBU.DailyRevenue, BillingSumByBU.DailyBilling);
                    BillingSumByBU.MonthlyRevenue = this._getMonthlyRevenue(aBillingFilterBU, BussinessUnit);

                    BillingSumByBU.TotalBillDaily = this._getTotalBillDaily(aBillingFilterBU, BussinessUnit);

                    if (oDevice.getData().system.phone) {
                        BillingSumByBU.TotalBillDailyViz = this._fillTotalBillDailyViz(BillingSumByBU.TotalBillDaily);

                        BillingSumByBU.LeftBottomLabel = BillingSumByBU.TotalBillDaily[0].Date;
                        BillingSumByBU.LeftTopLabel = BillingSumByBU.TotalBillDaily[0].TotalValue;

                        let legthTotalBillDaily = BillingSumByBU.TotalBillDaily.length - 1;
                        BillingSumByBU.RightBottomLabel = BillingSumByBU.TotalBillDaily[legthTotalBillDaily].Date;
                        BillingSumByBU.RightTopLabel = BillingSumByBU.TotalBillDaily[legthTotalBillDaily].TotalValue;
                        BillingSumByBU.MaxYValue = Math.max(...BillingSumByBU.TotalBillDaily.map(TotalBillDay => TotalBillDay.TotalValue));
                        BillingSumByBU.MaxXValue = legthTotalBillDaily;
                        BillingSumByBU.MinXValue = 0;
                        BillingSumByBU.MinYValue = Math.min(...BillingSumByBU.TotalBillDaily.map(TotalBillDay => TotalBillDay.TotalValue));

                    }

                    aBillingSumByBU.push(BillingSumByBU)

                })

                this._CalcTotalMonth(aBillingSumByBU, aBillingFilterBU);

                aBillingSumByBU = aBillingSumByBU.sort((a, b) => {
                    if (a.BusinessUnit == "Total") return -1;
                    if (b.BusinessUnit == "Total") return 1;
                    return a.BusinessUnit.localeCompare(b.BusinessUnit);
                });

                this.getModel("BillingInd").setProperty("/BillingSumByBU", aBillingSumByBU)
            },

            _CalcTotalMonth: function (aBillingSumByBU, aBillingFilterBU) {

                let BillingTotalByBU = {}

                BillingTotalByBU.DailyRevenue = 0;
                BillingTotalByBU.DailyBilling = 0;
                BillingTotalByBU.TotalToday = 0;
                BillingTotalByBU.MonthlyRevenue = 0;

                aBillingSumByBU.forEach(BillingSumByBU => {

                    BillingTotalByBU.BusinessUnit = this.getText("BusinessUnitTotal");

                    BillingTotalByBU.DailyRevenue = BillingSumByBU.DailyRevenue + BillingTotalByBU.DailyRevenue;
                    BillingTotalByBU.DailyBilling = BillingSumByBU.DailyBilling + BillingTotalByBU.DailyBilling;
                    BillingTotalByBU.TotalToday = BillingSumByBU.TotalToday + BillingTotalByBU.TotalToday;
                    BillingTotalByBU.MonthlyRevenue = BillingSumByBU.MonthlyRevenue + BillingTotalByBU.MonthlyRevenue;

                });

                BillingTotalByBU.TotalBillDaily = this._getTotalBillDailyTotal(aBillingFilterBU);

                const oDevice = this.getOwnerComponent().getModel("device")
                if (oDevice.getData().system.phone) {
                    BillingTotalByBU.TotalBillDailyViz = this._fillTotalBillDailyViz(BillingTotalByBU.TotalBillDaily);

                    BillingTotalByBU.LeftBottomLabel = BillingTotalByBU.TotalBillDaily[0].Date;
                    BillingTotalByBU.LeftTopLabel = BillingTotalByBU.TotalBillDaily[0].TotalValue;

                    let legthTotalBillDaily = BillingTotalByBU.TotalBillDaily.length - 1;
                    BillingTotalByBU.RightBottomLabel = BillingTotalByBU.TotalBillDaily[legthTotalBillDaily].Date;
                    BillingTotalByBU.RightTopLabel = BillingTotalByBU.TotalBillDaily[legthTotalBillDaily].TotalValue;
                    BillingTotalByBU.MaxYValue = Math.max(...BillingTotalByBU.TotalBillDaily.map(TotalBillDay => TotalBillDay.TotalValue));
                    BillingTotalByBU.MaxXValue = legthTotalBillDaily;
                    BillingTotalByBU.MinXValue = 0;
                    BillingTotalByBU.MinYValue = Math.min(...BillingTotalByBU.TotalBillDaily.map(TotalBillDay => TotalBillDay.TotalValue));

                }

                aBillingSumByBU.push(BillingTotalByBU);

            },

            _getTotalBillDailyTotal: function (aBillingFilterBU) {
                let aTotalBillDaily = []

                let DaysByMonthQty = new Date().getDate();

                for (let index = 0; index < DaysByMonthQty; index++) {

                    let TotalBillDaily = {};
                    let day = index + 1;

                    let oDateToCalculate = new Date(new Date().getFullYear(), new Date().getMonth(), day)

                    const oDateFormatComplete = sap.ui.core.format.DateFormat.getDateInstance({
                        pattern: "yyyy-MM-dd",
                        UTC: true
                    });
                    oDateToCalculate = oDateFormatComplete.format(new Date(oDateToCalculate))

                    const aBillingRevenueByBU = aBillingFilterBU.filter(function (BillingByBU) {
                        return (BillingByBU.BillingDate == oDateToCalculate
                            && BillingByBU.DocCategory == "H")
                    });
                    const oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
                        pattern: "dd/MM",
                        UTC: true
                    });
                    TotalBillDaily.Date = oDateFormat.format(new Date(oDateToCalculate))
                    TotalBillDaily.TotalValue = 0.00

                    let BillingRevenueTotal = 0.00;
                    aBillingRevenueByBU.forEach(BillingRevenueByBU => {

                        BillingRevenueTotal = Number(BillingRevenueByBU.NetValueConv) + BillingRevenueTotal;

                    });

                    const aBillingByBU = aBillingFilterBU.filter(function (BillingByBU) {
                        return (BillingByBU.BillingDate == oDateToCalculate
                            && BillingByBU.DocCategory != "H")
                    });

                    let BillingTotal = 0.00;
                    aBillingByBU.forEach(BillingByBU => {

                        BillingTotal = Number(BillingByBU.NetValueConv) + BillingTotal;

                    });


                    TotalBillDaily.TotalValue = BillingTotal.toFixed(2) - BillingRevenueTotal.toFixed(2)

                    TotalBillDaily.TotalValue = Math.trunc(TotalBillDaily.TotalValue);

                    aTotalBillDaily.push(TotalBillDaily)

                }

                return aTotalBillDaily;

            },

            _fillTotalBillDailyViz: function (TotalBillDaily) {
                let aTotalBillDailyViz = []

                for (let index = 0; index < TotalBillDaily.length; index++) {
                    let TotalBillDailys = {}
                    const TotalBillDay = TotalBillDaily[index];

                    TotalBillDailys.x = index;
                    TotalBillDailys.y = TotalBillDay.TotalValue;

                    aTotalBillDailyViz.push(TotalBillDailys);

                }

                return aTotalBillDailyViz

            },

            _convDateBillingFilterBU: function (aBillingFilterBU) {

                const oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
                    pattern: "yyyy-MM-dd",
                    UTC: true
                });

                aBillingFilterBU.forEach(BillingFilterBU => {

                    BillingFilterBU.BillingDate = oDateFormat.format(new Date(BillingFilterBU.BillingDate));
                });

                return aBillingFilterBU;

            },

            _getMonthlyRevenue: function (aBillingFilterBU, BussinessUnit) {

                let MonthlyReturns = 0.00;
                let MonthlyRevenue = 0.00;
                let TotalMonthlyRevenue = 0.00;
                const oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
                    pattern: "yyyy-MM-dd",
                    UTC: true
                });
                let oDateTo = oDateFormat.format(new Date());
                let oDateFrom = oDateFormat.format(new Date(new Date().getFullYear(), new Date().getMonth(), 1));


                let aReturnsBillMonthly = aBillingFilterBU.filter(function (BillingByBU) {
                    return (BillingByBU.BusinessUnit == BussinessUnit && BillingByBU.DocCategory == "H" && BillingByBU.BillingDate >= oDateFrom && BillingByBU.BillingDate <= oDateTo);
                });

                aReturnsBillMonthly.forEach(ReturnsBillMonthly => {

                    MonthlyReturns = Number(ReturnsBillMonthly.NetValueConv) + MonthlyReturns;

                });
                MonthlyReturns = MonthlyReturns.toFixed(2)


                let aRevenueBillMonthly = aBillingFilterBU.filter(function (BillingByBU) {
                    return (BillingByBU.BusinessUnit == BussinessUnit && BillingByBU.DocCategory != "H" && BillingByBU.BillingDate >= oDateFrom && BillingByBU.BillingDate <= oDateTo);
                });

                aRevenueBillMonthly.forEach(RevenueBillMonthly => {

                    MonthlyRevenue = Number(RevenueBillMonthly.NetValueConv) + MonthlyRevenue;

                });
                MonthlyRevenue = MonthlyRevenue.toFixed(2)

                TotalMonthlyRevenue = MonthlyRevenue - MonthlyReturns;

                TotalMonthlyRevenue = Math.trunc(TotalMonthlyRevenue);

                return TotalMonthlyRevenue;

            },

            _getTotalToday: function (DailyRevenue, DailyBilling) {
                let TotalToday = 0.00;

                TotalToday = DailyBilling - DailyRevenue;
                TotalToday = Math.trunc(TotalToday)
                return TotalToday;

            },

            _getDailyBilling: function (aBillingFilterBU, BussinessUnit) {


                let DailyReturns = 0.00;

                //let CurrentDay = new Date()
                //const oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
                //    pattern: "yyyy-MM-dd",
                //    UTC: true
                //});
                //CurrentDay = oDateFormat.format(new Date(CurrentDay))

                let aFiltersBlock = [];
                this.pushDateControlFilter("BillingDateFilter", "BillingDate", aFiltersBlock);

                let aBillingFilterDate = this._ManualFilterArray(aBillingFilterBU, aFiltersBlock)

                let aBillingBillDay = aBillingFilterDate.filter(function (BillingByBU) {
                    return (BillingByBU.BusinessUnit == BussinessUnit //&& BillingByBU.BillingDate == CurrentDay
                        && BillingByBU.DocCategory != "H");

                });

                aBillingBillDay.forEach(BillingBillDay => {

                    DailyReturns = Number(BillingBillDay.NetValueConv) + DailyReturns;

                });

                DailyReturns = Math.trunc(DailyReturns)

                return DailyReturns;

            },

            _getTotalBillDaily: function (aBillingFilterBU, BussinessUnit) {
                let aTotalBillDaily = []

                let DaysByMonthQty = new Date().getDate();

                for (let index = 0; index < DaysByMonthQty; index++) {

                    let TotalBillDaily = {};
                    let day = index + 1;

                    let oDateToCalculate = new Date(new Date().getFullYear(), new Date().getMonth(), day)

                    const oDateFormatComplete = sap.ui.core.format.DateFormat.getDateInstance({
                        pattern: "yyyy-MM-dd",
                        UTC: true
                    });
                    oDateToCalculate = oDateFormatComplete.format(new Date(oDateToCalculate))

                    const aBillingRevenueByBU = aBillingFilterBU.filter(function (BillingByBU) {
                        return (BillingByBU.BusinessUnit == BussinessUnit && BillingByBU.BillingDate == oDateToCalculate
                            && BillingByBU.DocCategory == "H")
                    });
                    const oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
                        pattern: "dd/MM",
                        UTC: true
                    });
                    TotalBillDaily.Date = oDateFormat.format(new Date(oDateToCalculate))
                    TotalBillDaily.TotalValue = 0.00

                    let BillingRevenueTotal = 0.00;
                    aBillingRevenueByBU.forEach(BillingRevenueByBU => {

                        BillingRevenueTotal = Number(BillingRevenueByBU.NetValueConv) + BillingRevenueTotal;

                    });

                    const aBillingByBU = aBillingFilterBU.filter(function (BillingByBU) {
                        return (BillingByBU.BusinessUnit == BussinessUnit && BillingByBU.BillingDate == oDateToCalculate
                            && BillingByBU.DocCategory != "H")
                    });

                    let BillingTotal = 0.00;
                    aBillingByBU.forEach(BillingByBU => {

                        BillingTotal = Number(BillingByBU.NetValueConv) + BillingTotal;

                    });


                    TotalBillDaily.TotalValue = BillingTotal.toFixed(2) - BillingRevenueTotal.toFixed(2)

                    TotalBillDaily.TotalValue = Math.trunc(TotalBillDaily.TotalValue);

                    aTotalBillDaily.push(TotalBillDaily)

                }

                return aTotalBillDaily;

            },

            _getDailyRevenue: function (aBillingFilterBU, BussinessUnit) {

                let DailyRevenue = 0.00;

                // let CurrentDay = new Date()
                //const oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
                //    pattern: "yyyy-MM-dd",
                //    UTC: true
                //});
                // CurrentDay = oDateFormat.format(new Date(CurrentDay))
                let aFiltersBlock = [];
                this.pushDateControlFilter("BillingDateFilter", "BillingDate", aFiltersBlock);

                let aBillingFilterDate = this._ManualFilterArray(aBillingFilterBU, aFiltersBlock)

                let aBillingBillDay = aBillingFilterDate.filter(function (BillingByBU) {
                    return (BillingByBU.BusinessUnit == BussinessUnit //&& BillingByBU.BillingDate == CurrentDay
                        && BillingByBU.DocCategory == "H");

                });

                aBillingBillDay.forEach(BillingBillDay => {

                    DailyRevenue = Number(BillingBillDay.NetValueConv) + DailyRevenue;

                });

                DailyRevenue = Math.trunc(DailyRevenue)
                return DailyRevenue;
            },

            _getBillingByBU: function (aBillingByBU) {

                let aBillingFilterBU = []
                let aFiltersBlock = [];
                this.pushGenericControlFilter("BusinessUnitFilter", aFiltersBlock)

                aFiltersBlock[0].aFilters.forEach(Filter => {

                    let aBillingFilter = aBillingByBU.filter(function (BillingByBU) {
                        return (BillingByBU.BusinessUnit == Filter.oValue1);

                    });

                    aBillingFilterBU.push(...aBillingFilter)

                });

                return aBillingFilterBU;

            },

        });
    });
